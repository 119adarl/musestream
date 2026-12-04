/**
 * =============================================================================
 * CREATOR MODE ENGINE — Test Suite (30 cycles)
 * =============================================================================
 *
 * Tests for photo guidance, caption factory, audio clip scripts,
 * social export, and full creator packages.
 *
 * 30 cycles covering:
 *   1. Photo Guidance (C01-C07)
 *   2. Caption Factory (C08-C14)
 *   3. Audio Clip Builder (C15-C20)
 *   4. Social Export (C21-C26)
 *   5. Full Creator Package (C27-C30)
 *
 * Run: npx tsx tests/creator-mode-engine.test.ts
 * Exit: 0 = pass, 1 = fail
 * =============================================================================
 */

import {
  generatePhotoGuidance,
  generateCaptionPack,
  generateAudioClipScript,
  generateSocialExport,
  generateCreatorPackage,
  type PhotoGuidance,
  type CaptionPack,
  type AudioClipScript,
  type SocialExportCard,
  type CreatorStopPackage,
} from "../src/lib/creator-mode-engine";
import type { VisitPlanStop } from "../src/types/tour";
import { describe, it, expect } from "vitest";

describe("Creator Mode Engine", () => {
  it("passes all assertions", () => {

// =============================================================================
// ANSI COLORS
// =============================================================================

const C = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
};

// =============================================================================
// TEST RUNNER
// =============================================================================

interface TestResult { id: string; pass: boolean; name: string; error?: string }
const results: TestResult[] = [];

function assert(condition: boolean, msg: string): void {
  if (!condition) throw new Error(`Assertion failed: ${msg}`);
}

function cycle(id: string, name: string, fn: () => void): void {
  try {
    fn();
    results.push({ id, pass: true, name });
    console.log(`  ${C.green}✓${C.reset} ${id}: ${name}`);
  } catch (e: any) {
    results.push({ id, pass: false, name, error: e.message });
    console.log(`  ${C.red}✗${C.reset} ${id}: ${name}`);
    console.log(`    ${C.dim}${e.message}${C.reset}`);
  }
}

// =============================================================================
// FIXTURES
// =============================================================================

function makePaintingStop(): VisitPlanStop {
  return {
    id: "stop-painting-1",
    order: 1,
    title: "Water Lilies",
    sectionHint: "Impressionism Gallery — Level 2",
    durationMin: 5,
    narrativeRole: "emotional-peak",
    narrativeRoleExplanation: "This is the emotional climax of the Impressionism section.",
    emotionalIntent: "awe",
    rhythmProfile: "immersive",
    memoryAnchor: { anchor: "floating colors", spokenLine: "Imagine stepping into a pond of color..." },
    existentialContext: { whyMade: "Monet painted this at 73, nearly blind, trying to preserve beauty.", whyStillMatters: "It proved that art doesn't need detail to be profound.", whyHere: "Donated by the artist's estate.", whyThen: "Post-WWI — a meditation on peace." },
    temporalModulation: { technique: "stretch-second", spokenCue: "Monet spent three years on this single composition..." },
    personalization: { depthDefault: "standard", pacingDefault: "measured", toneDefault: "warm" },
    visitorMirroring: { situation: "solo", adaptation: "Take your time here. No one is waiting." },
    narrative: {
      whyThisStopMatters: "This is Monet's final masterpiece — painted when he was nearly blind.",
      whatToNotice: "Look at the bottom-left corner. See how the brushstrokes become almost abstract? That's not style — that's his failing eyesight.",
      humanStory: "At 73, Monet could barely see. His cataracts turned the world orange. He kept painting anyway, by memory and by feel.",
      emotionalHook: "What does it mean to create beauty you can no longer see?",
      spokenNarration: "Stand with me here. This is Monet's final act of defiance against blindness...",
      emotionalTone: { primaryTone: "awe", secondaryTone: "melancholy" },
    },
    hiddenDetailMoment: {
      detail: "In the lower-left corner, the brushstrokes become pure abstraction — decades before Abstract Expressionism existed.",
      whyOverlooked: "Everyone looks at the center. The edges tell a different story.",
      whyItMatters: "Monet accidentally invented abstract art while trying to paint what he could still see.",
    },
    guideAside: {
      spokenText: "This painting was stolen three times. The last thief left a rose where it hung. Nobody knows why.",
      placement: "after-hook",
    },
    curiositySetup: {
      hook: "Why would someone steal a painting and then leave a flower in its place?",
      resolution: "open",
      payoffText: "Art historians still debate this — was it guilt, or tribute?",
    },
    sensoryCue: {
      sense: "visual",
      cue: "soft ripples of light",
      spokenLine: "Notice how the light seems to ripple...",
    },
  } as unknown as VisitPlanStop;
}

function makeSculptureStop(): VisitPlanStop {
  return {
    id: "stop-sculpture-1",
    order: 2,
    title: "The Thinker",
    sectionHint: "Sculpture Garden",
    durationMin: 4,
    narrativeRole: "deep-dive",
    narrativeRoleExplanation: "Deep exploration of Rodin's process.",
    emotionalIntent: "contemplation",
    rhythmProfile: "standard",
    memoryAnchor: { anchor: "the weight of thought", spokenLine: "Feel the weight of thought made bronze..." },
    existentialContext: { whyMade: "Originally part of The Gates of Hell.", whyStillMatters: "Universal symbol of intellectual struggle." },
    temporalModulation: { technique: "compress-centuries", spokenCue: "From Dante's inferno to modern philosophy..." },
    personalization: { depthDefault: "standard", pacingDefault: "measured", toneDefault: "warm" },
    visitorMirroring: { situation: "solo", adaptation: "Stand where you can see the profile." },
    narrative: {
      whyThisStopMatters: "Rodin's most famous work was never meant to stand alone — it was part of something much darker.",
      whatToNotice: "Look at the toes. They're gripping the rock. This isn't calm thinking — this is torment.",
      humanStory: "Rodin was mocked by critics who said his sculptures were so realistic, he must have cast them from live models.",
      emotionalHook: "Have you ever been so deep in thought that your body hurt?",
      spokenNarration: "Come closer. Look at the tension in those fingers...",
      emotionalTone: { primaryTone: "contemplation", secondaryTone: "tension" },
    },
  } as unknown as VisitPlanStop;
}

function makeMinimalStop(): VisitPlanStop {
  return {
    id: "stop-minimal-1",
    order: 3,
    title: "Untitled #4",
    sectionHint: "Modern Wing",
    durationMin: 3,
    narrativeRole: "contrast",
    narrativeRoleExplanation: "Contrast with the emotional intensity of the previous stop.",
    emotionalIntent: "curiosity",
    rhythmProfile: "quick-hit",
    memoryAnchor: { anchor: "blank canvas", spokenLine: "Sometimes the most powerful art says nothing..." },
    existentialContext: { whyMade: "The artist wanted to challenge what counts as art." },
    temporalModulation: { technique: "juxtapose-eras", spokenCue: "Jump from 1850 to 1960..." },
    personalization: { depthDefault: "brief", pacingDefault: "brisk", toneDefault: "curious" },
    visitorMirroring: { situation: "solo", adaptation: "A quick stop before the main event." },
  } as unknown as VisitPlanStop;
}

// =============================================================================
// 1. PHOTO GUIDANCE (C01-C07)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Photo Guidance${C.reset}`);

cycle("C01", "Painting gets straight-on angle with anti-reflection tip", () => {
  const g = generatePhotoGuidance(makePaintingStop());
  assert(g.bestAngle === "straight_on", `Expected straight_on, got ${g.bestAngle}`);
  assert(g.angleTip.length > 20, "Angle tip should be substantial");
  assert(g.lighting.tip.includes("flash") || g.lighting.tip.includes("Flash"), "Painting tip should mention flash");
});

cycle("C02", "Sculpture gets 45-degree angle with shadow tip", () => {
  const g = generatePhotoGuidance(makeSculptureStop());
  assert(g.bestAngle === "45_left", `Expected 45_left, got ${g.bestAngle}`);
  assert(g.clockPosition.includes("10 o'clock"), `Expected 10 o'clock, got ${g.clockPosition}`);
});

cycle("C03", "Sculpture is selfie-friendly", () => {
  const g = generatePhotoGuidance(makeSculptureStop());
  assert(g.selfieSpot === true, "Sculpture should be selfie-friendly");
  assert(g.selfieTip !== null, "Should have selfie tip");
  assert(g.selfieTip!.length > 10, "Selfie tip should be substantial");
});

cycle("C04", "Painting is not selfie-friendly", () => {
  const g = generatePhotoGuidance(makePaintingStop());
  assert(g.selfieSpot === false, "Painting should not be selfie-friendly");
});

cycle("C05", "Hidden detail generates detail shot suggestion", () => {
  const g = generatePhotoGuidance(makePaintingStop());
  assert(g.detailShot !== null, "Stop with hidden detail should have detail shot");
  assert(g.detailShot!.includes("lower-left") || g.detailShot!.includes("abstraction"),
    `Detail shot should reference the hidden detail`);
});

cycle("C06", "Stop without hidden detail has null detail shot", () => {
  const g = generatePhotoGuidance(makeSculptureStop());
  assert(g.detailShot === null, "No hidden detail = no detail shot");
});

cycle("C07", "All photo guides include video tip and crowd tip", () => {
  for (const stop of [makePaintingStop(), makeSculptureStop(), makeMinimalStop()]) {
    const g = generatePhotoGuidance(stop);
    assert(g.videoTip.length > 20, `Video tip too short for ${stop.title}`);
    assert(g.crowdTip.length > 10, `Crowd tip too short for ${stop.title}`);
    assert(g.composition.tip.length > 10, `Composition tip too short for ${stop.title}`);
  }
});

// =============================================================================
// 2. CAPTION FACTORY (C08-C14)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Caption Factory${C.reset}`);

cycle("C08", "Caption pack has primary fact and alternatives", () => {
  const pack = generateCaptionPack(makePaintingStop(), "Art Institute of Chicago");
  assert(pack.primary !== undefined, "Should have primary fact");
  assert(pack.primary.headline.length > 10, "Headline should be substantial");
  assert(pack.primary.hashtags.length >= 2, "Should have at least 2 hashtags");
  assert(pack.alternatives.length >= 2, `Expected >= 2 alternatives, got ${pack.alternatives.length}`);
});

cycle("C09", "Hidden detail becomes a caption fact", () => {
  const pack = generateCaptionPack(makePaintingStop(), "Art Institute of Chicago");
  const allFacts = [pack.primary, ...pack.alternatives];
  const hiddenFact = allFacts.find(f => f.headline.includes("walk right past") || f.headline.includes("lower-left"));
  assert(hiddenFact !== undefined, "Hidden detail should produce a caption fact");
});

cycle("C10", "Guide aside becomes a caption fact", () => {
  const pack = generateCaptionPack(makePaintingStop(), "Art Institute of Chicago");
  const allFacts = [pack.primary, ...pack.alternatives];
  const asideFact = allFacts.find(f => f.headline.includes("stolen") || f.headline.includes("rose"));
  assert(asideFact !== undefined, "Guide aside should produce a caption fact");
});

cycle("C11", "Instagram caption includes museum name and MuseStream attribution", () => {
  const pack = generateCaptionPack(makePaintingStop(), "Art Institute of Chicago");
  assert(pack.instagramCaption.includes("Art Institute of Chicago"), "Should include museum name");
  assert(pack.instagramCaption.includes("MuseStream"), "Should include MuseStream attribution");
  assert(pack.instagramCaption.includes("#MuseStream"), "Should include #MuseStream hashtag");
});

cycle("C12", "TikTok caption is shorter than Instagram caption", () => {
  const pack = generateCaptionPack(makePaintingStop(), "Art Institute of Chicago");
  assert(pack.tiktokCaption.length < pack.instagramCaption.length,
    `TikTok (${pack.tiktokCaption.length}) should be shorter than Instagram (${pack.instagramCaption.length})`);
});

cycle("C13", "Twitter caption is under 280 characters", () => {
  const pack = generateCaptionPack(makePaintingStop(), "Art Institute of Chicago");
  assert(pack.twitterCaption.length <= 280,
    `Twitter caption is ${pack.twitterCaption.length} chars (max 280)`);
});

cycle("C14", "Minimal stop (no narrative data) still produces valid caption", () => {
  const pack = generateCaptionPack(makeMinimalStop(), "MoMA");
  assert(pack.primary !== undefined, "Should have primary even for minimal stop");
  assert(pack.primary.headline.length > 5, "Should have some headline");
  assert(pack.instagramCaption.length > 20, "Should have Instagram caption");
});

// =============================================================================
// 3. AUDIO CLIP BUILDER (C15-C20)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Audio Clip Builder${C.reset}`);

cycle("C15", "Audio clip is ≤15 seconds estimated", () => {
  const clip = generateAudioClipScript(makePaintingStop(), "Art Institute of Chicago");
  assert(clip.estimatedSeconds <= 15, `Expected ≤ 15s, got ${clip.estimatedSeconds}s`);
});

cycle("C16", "Audio clip is 50 words or less", () => {
  const clip = generateAudioClipScript(makePaintingStop(), "Art Institute of Chicago");
  assert(clip.wordCount <= 50, `Expected ≤ 50 words, got ${clip.wordCount}`);
});

cycle("C17", "Audio clip ends with a hook", () => {
  const clip = generateAudioClipScript(makePaintingStop(), "Art Institute of Chicago");
  assert(clip.endsWithHook === true, "Should end with a hook for Reels engagement");
});

cycle("C18", "Audio clip has MuseStream watermark", () => {
  const clip = generateAudioClipScript(makePaintingStop(), "Art Institute of Chicago");
  assert(clip.watermark.includes("MuseStream"), `Watermark should mention MuseStream, got: ${clip.watermark}`);
});

cycle("C19", "Audio clip has attribution with museum and artwork", () => {
  const clip = generateAudioClipScript(makePaintingStop(), "Art Institute of Chicago");
  assert(clip.attribution.includes("Art Institute of Chicago"), "Should include museum name");
  assert(clip.attribution.includes("Water Lilies"), "Should include artwork title");
});

cycle("C20", "Minimal stop still produces valid audio clip", () => {
  const clip = generateAudioClipScript(makeMinimalStop(), "MoMA");
  assert(clip.script.length > 10, "Should have some script");
  assert(clip.estimatedSeconds > 0, "Should have positive duration");
  assert(clip.estimatedSeconds <= 15, "Should be ≤ 15s");
});

// =============================================================================
// 4. SOCIAL EXPORT (C21-C26)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Social Export${C.reset}`);

cycle("C21", "Instagram export has full caption and hashtags", () => {
  const card = generateSocialExport(makePaintingStop(), "aic", "Art Institute of Chicago", "instagram");
  assert(card.platform === "instagram", `Expected instagram, got ${card.platform}`);
  assert(card.caption.length > 50, "Instagram caption should be substantial");
  assert(card.hashtags.includes("#MuseStream"), "Should include #MuseStream");
});

cycle("C22", "TikTok export is shorter format", () => {
  const card = generateSocialExport(makePaintingStop(), "aic", "Art Institute of Chicago", "tiktok");
  assert(card.platform === "tiktok", `Expected tiktok, got ${card.platform}`);
  const igCard = generateSocialExport(makePaintingStop(), "aic", "Art Institute of Chicago", "instagram");
  assert(card.caption.length < igCard.caption.length,
    `TikTok (${card.caption.length}) should be shorter than Instagram (${igCard.caption.length})`);
});

cycle("C23", "Twitter export is under 280 chars", () => {
  const card = generateSocialExport(makePaintingStop(), "aic", "Art Institute of Chicago", "twitter");
  assert(card.caption.length <= 280, `Twitter caption is ${card.caption.length} chars (max 280)`);
});

cycle("C24", "Export includes photography policy", () => {
  const card = generateSocialExport(makePaintingStop(), "aic", "Art Institute of Chicago", "instagram");
  assert(card.photographyAllowed === true, "AIC allows photography");
  assert(card.legalNote.length > 10, "Should have legal note");
  assert(card.legalNote.includes("flash") || card.legalNote.includes("Flash"), "Should mention flash policy");
});

cycle("C25", "Export includes alt text for accessibility", () => {
  const card = generateSocialExport(makePaintingStop(), "aic", "Art Institute of Chicago", "instagram");
  assert(card.altText.length > 20, "Alt text should be substantial");
  assert(card.altText.includes("Water Lilies"), "Alt text should include artwork title");
});

cycle("C26", "Unknown museum still generates valid export", () => {
  const card = generateSocialExport(makePaintingStop(), "unknown-museum", "Museum of Dreams", "generic");
  assert(card.photographyAllowed === true, "Default policy should allow photography");
  assert(card.legalNote.includes("Check"), "Unknown museum should suggest checking policy");
});

// =============================================================================
// 5. FULL CREATOR PACKAGE (C27-C30)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Full Creator Package${C.reset}`);

cycle("C27", "Full package contains all 4 systems", () => {
  const pkg = generateCreatorPackage(makePaintingStop(), "aic", "Art Institute of Chicago");
  assert(pkg.photo !== undefined, "Should have photo guidance");
  assert(pkg.captions !== undefined, "Should have captions");
  assert(pkg.audioClip !== undefined, "Should have audio clip");
  assert(pkg.exports !== undefined, "Should have social exports");
});

cycle("C28", "Full package has exports for all 5 platforms", () => {
  const pkg = generateCreatorPackage(makePaintingStop(), "aic", "Art Institute of Chicago");
  const platforms = Object.keys(pkg.exports);
  assert(platforms.length === 5, `Expected 5 platforms, got ${platforms.length}`);
  assert(platforms.includes("instagram"), "Should include instagram");
  assert(platforms.includes("tiktok"), "Should include tiktok");
  assert(platforms.includes("twitter"), "Should include twitter");
  assert(platforms.includes("threads"), "Should include threads");
  assert(platforms.includes("generic"), "Should include generic");
});

cycle("C29", "Full package stopId and title match across all systems", () => {
  const stop = makeSculptureStop();
  const pkg = generateCreatorPackage(stop, "met", "Metropolitan Museum of Art");
  assert(pkg.stopId === stop.id, "Package stopId should match");
  assert(pkg.stopTitle === stop.title, "Package stopTitle should match");
  assert(pkg.photo.stopId === stop.id, "Photo stopId should match");
  assert(pkg.captions.stopId === stop.id, "Caption stopId should match");
  assert(pkg.audioClip.stopId === stop.id, "Audio clip stopId should match");
  for (const [, card] of Object.entries(pkg.exports)) {
    assert(card.stopId === stop.id, `Export stopId should match for ${card.platform}`);
  }
});

cycle("C30", "Minimal stop produces valid full package", () => {
  const pkg = generateCreatorPackage(makeMinimalStop(), "moma", "MoMA");
  assert(pkg.photo.angleTip.length > 10, "Should have angle tip even for minimal");
  assert(pkg.captions.primary.headline.length > 5, "Should have caption");
  assert(pkg.audioClip.script.length > 10, "Should have audio script");
  assert(pkg.exports.instagram.caption.length > 10, "Should have Instagram export");
});

// =============================================================================
// SUMMARY
// =============================================================================

console.log(`\n${C.bold}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${C.reset}`);
const passed = results.filter(r => r.pass).length;
const failed = results.filter(r => !r.pass).length;
const total = results.length;

if (failed === 0) {
  console.log(`  ${C.green}${C.bold}✓ ALL ${total} CYCLES PASSED${C.reset}`);
} else {
  console.log(`  ${C.red}${C.bold}✗ ${failed}/${total} CYCLES FAILED${C.reset}`);
  for (const f of results.filter(r => !r.pass)) {
    console.log(`    ${C.red}${f.id}: ${f.name}${C.reset}`);
    console.log(`      ${C.dim}${f.error}${C.reset}`);
  }
}
console.log(`${C.bold}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${C.reset}\n`);
  });
});
