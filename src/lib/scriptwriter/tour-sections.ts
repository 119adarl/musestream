/**
 * Tour Section Generators — opening, closing, walking, check-in, orientation.
 * Split from tour-scriptwriter.ts lines 3905-4326.
 */

import type { Language } from "../i18n/languages";
import type { PlannedTour, PlannedStop, TourModeConfig, VisitorProfile } from "../tour-planner";
import type { NarrativePhase } from "../narrative-first-builder";
import type { EmotionalTone } from "@/types/tour";
import { wrapSSML, enrichSSML, pause, emphasis, slow, soft, contemplative, lively, measured, emotionProsody, breathPause, dramaticBeat } from "./ssml";
import { PACING_WORD_LIMITS } from "./pacing";

function _validateStoryFirst(
  firstSentence: string,
  objectTitle: string,
  language: Language
): { isValid: boolean; reason?: string } {
  const lowerSentence = firstSentence.toLowerCase();
  const lowerTitle = objectTitle.toLowerCase();
  
  // Check for gallery number patterns
  const galleryPatterns = [
    /gallery\s*\d+/i,
    /galería\s*\d+/i,
    /גלריה\s*\d+/i,
    /room\s*\d+/i,
    /sala\s*\d+/i,
    /חדר\s*\d+/i,
  ];
  
  for (const pattern of galleryPatterns) {
    if (pattern.test(lowerSentence)) {
      return { isValid: false, reason: "First sentence mentions gallery number" };
    }
  }
  
  // Check if first sentence contains the object title
  if (lowerSentence.includes(lowerTitle)) {
    return { isValid: false, reason: "First sentence mentions object title" };
  }
  
  // Check for object-first patterns
  const objectFirstPatterns = [
    /^this is\s+(a|an|the)/i,
    /^this\s+(painting|sculpture|work|piece)/i,
    /^before you\s+(is|stands)/i,
    /^here we (have|see)/i,
    /^welcome to/i,
    /^esta es\s+(una?|el|la)/i,
    /^esto es/i,
    /^aquí (vemos|tenemos)/i,
    /^bienvenidos a/i,
    /^זו\s+(ה|יצירה)/i,
    /^לפניכם/i,
    /^ברוכים הבאים/i,
  ];
  
  for (const pattern of objectFirstPatterns) {
    if (pattern.test(lowerSentence)) {
      return { isValid: false, reason: "First sentence uses object-first pattern" };
    }
  }
  
  return { isValid: true };
}

/**
 * Shorten text to maximum number of words
 */
export function shortenToMaxWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) {
    return text.trim();
  }
  return words.slice(0, maxWords).join(" ");
}

/**
 * Generate the reflective check-in script — spoken AFTER a stop.
 *
 * Structure:
 *   1. Question — warm, slow, inviting
 *   2. Pause   — give the visitor time to process
 *   3. Follow-up — concrete options, lively delivery
 *   4. Wait    — long pause for voice/button response
 *
 * The SSML is the *question* portion only.  The response handling
 * (and the guide's adaptive acknowledgment) happens at runtime via
 * the heartbeat / feedback engine.
 */
export function generateCheckInScript(
  checkIn: import("../tour-planner").ReflectiveCheckIn,
  isQuick: boolean,
): { ssml: string; plainText: string } {
  const plainText = `${checkIn.question} ${checkIn.followUp}`;

  const ssmlParts = [
    // Transition breath — signal the shift from narration to dialogue
    breathPause(),

    // Question — warm, slow, direct eye-contact energy
    soft(enrichSSML(checkIn.question)),
    pause(isQuick ? 800 : 1200),

    // Follow-up — slightly more energised, offering concrete choices
    `<prosody rate="98%">${enrichSSML(checkIn.followUp)}</prosody>`,

    // Wait for response — enough for the visitor to decide, not enough
    // to feel abandoned. Real guides wait ~1.5s before moving on.
    // CADENCE FIX: 2500ms was creating awkward dead air on headphones.
    pause(isQuick ? 1200 : 1800),
  ];

  return { ssml: wrapSSML(ssmlParts.join(" ")), plainText };
}

/**
 * Generate the walking commentary script — spoken BETWEEN stops.
 *
 * Structure:
 *   1. Passing-by  — conversational, sets the physical scene
 *   2. Bridge      — measured, connects previous stop to upcoming one
 *   3. Look-for    — lively, invites active observation while walking
 *
 * In "quick" mode the commentary is shorter but still present so the
 * visitor never feels like they're just shuffling between rooms.
 */
export function generateWalkingCommentaryScript(
  commentary: import("../tour-planner").WalkingCommentary,
  isQuick: boolean,
): { ssml: string; plainText: string } {
  // A real guide says at most ONE thought while walking. Not a lecture.
  // Standard tours: passing-by + one of (narrativeBridge OR lookFor).
  // Quick tours: just the passing-by.
  // Only deep/full mode would include preview and comparison (handled by
  // the caller via modeConfig, not here — we keep it lean).

  const plainParts: string[] = [commentary.passingBy];
  const ssmlParts: string[] = [
    // 1. Passing-by — conversational, friendly
    `<prosody rate="${isQuick ? "105%" : "98%"}">${enrichSSML(commentary.passingBy)}</prosody>`,
    breathPause(),
  ];

  if (!isQuick) {
    // Pick ONE continuation — narrative bridge OR look-for, not both.
    // Alternate to maintain variety across stops.
    const useNarrativeBridge = Math.random() > 0.5;
    if (useNarrativeBridge && commentary.narrativeBridge) {
      plainParts.push(commentary.narrativeBridge);
      ssmlParts.push(
        measured(enrichSSML(commentary.narrativeBridge)),
        pause(500),
      );
    } else if (commentary.lookFor) {
      plainParts.push(commentary.lookFor);
      ssmlParts.push(
        lively(emphasis(enrichSSML(commentary.lookFor), "moderate")),
        pause(600),
      );
    }
  }

  const plainText = plainParts.join(" ");
  return { ssml: wrapSSML(ssmlParts.join(" ")), plainText };
}

/**
 * Generate the orientation script — spoken BEFORE the first object.
 *
 * Structure:
 *   1. Museum position   — warm, slow (grounds the visitor physically)
 *   2. Story preview     — measured, builds anticipation
 *   3. Teaser 1          — lively, pique curiosity
 *   4. Teaser 2          — lively, pique curiosity further
 *   5. Transition breath — silence before the opening hook
 *
 * Even in "quick" mode the orientation is never skipped — it's just tighter.
 */
export function generateOrientationScript(
  tour: PlannedTour,
  _modeConfig: TourModeConfig,
): { ssml: string; plainText: string } {
  const { orientation } = tour;
  const isFirstTimer = tour.visitorProfile?.isFirstTimer ?? false;

  // ── First-timer spatial context ──────────────────────────────────────
  // Before the normal orientation, give the first-timer a mental map:
  // where they are, how the museum is laid out, and basic logistics.
  const firstTimerPreamble = isFirstTimer
    ? `Alright, here's the layout: ${orientation.museumPosition} Our tour stays mostly on this level. No stairs unless I say so. If you need a bathroom or water — just let me know. `
    : "";

  const plainParts = [
    firstTimerPreamble,
    orientation.museumPosition,
    orientation.storyPreview,
    orientation.teaser1,
    orientation.teaser2,
  ].filter(Boolean);
  const plainText = plainParts.join(" ");

  const isQuick = tour.tourMode === "quick";

  const ssmlParts = [
    // 1. Museum position — warm, grounding
    // CADENCE FIX: "slow" (~75%) made the opening sluggish. A real guide
    // starts warm and slightly under-paced, not dramatically slow.
    // 93% is perceptibly unhurried without dragging.
    `<prosody rate="93%">${emphasis(enrichSSML(orientation.museumPosition), "moderate")}</prosody>`,
    pause(isQuick ? 300 : 500),

    // 2. Story preview — measured, informational but enticing
    measured(enrichSSML(orientation.storyPreview)),
    pause(isQuick ? 300 : 600),

    // 3. Teaser 1 — lively, spark curiosity
    lively(emphasis(enrichSSML(orientation.teaser1), "moderate")),
    breathPause(),

    // 4. Teaser 2 — lively, build further
    lively(emphasis(enrichSSML(orientation.teaser2), "moderate")),
    pause(isQuick ? 400 : 800),
  ];

  return { ssml: wrapSSML(ssmlParts.join(" ")), plainText };
}

/**
 * Generate opening script
 *
 * Structure:
 *   1. Welcome — warm, slow, strong emphasis
 *   2. Hook — contemplative pacing, dramatic beat after
 *   3. Theme intro — measured delivery
 *   4. Promise — lively pacing to build anticipation
 */
export function generateOpeningScript(tour: PlannedTour, modeConfig: TourModeConfig): { ssml: string; plainText: string } {
  const { opening, museum } = tour;
  const isFirstTimer = tour.visitorProfile?.isFirstTimer ?? false;

  // For first-timers: add a settling instruction before the welcome
  const settlingText = isFirstTimer
    ? `Find a comfortable spot to stand. You don't need to be right next to anything yet — I'll tell you where to look. `
    : "";
  const welcomeText = `${settlingText}Welcome to ${museum.name}.`;

  // Quick mode: tighter opening — skip the contemplative hook delivery
  if (tour.tourMode === "quick") {
    const plainText = `${welcomeText} ${opening.hook} ${opening.promise}`;
    const ssmlParts = [
      `<prosody rate="medium">${emphasis(enrichSSML(welcomeText), "moderate")}</prosody>`,
      pause(400),
      lively(enrichSSML(opening.hook)),
      pause(300),
      lively(enrichSSML(opening.promise)),
      breathPause(),
    ];
    return { ssml: wrapSSML(ssmlParts.join(" ")), plainText };
  }

  // Standard / deep opening — now introduces theme AND emotional arc
  const arcIntro = opening.arcIntro || "";
  const plainText = [welcomeText, opening.hook, opening.themeIntro, arcIntro, opening.promise]
    .filter(Boolean)
    .join(" ");

  const ssmlParts = [
    // Welcome — warm, strong, let the name land
    // CADENCE FIX: "slow" (~75%) dragged the opening. 93% is warm without sluggish.
    `<prosody rate="93%">${emphasis(enrichSSML(welcomeText), "strong")}</prosody>`,
    pause(500),

    // Hook — the emotional doorway; contemplative pace
    contemplative(enrichSSML(opening.hook)),
    dramaticBeat(),

    // Theme intro — measured, informational
    measured(enrichSSML(opening.themeIntro)),
    pause(400),

    // Emotional arc intro — sets expectations for the journey's shape
    ...(arcIntro ? [
      breathPause(),
      soft(enrichSSML(arcIntro)),
      pause(400),
    ] : []),

    // Promise — slightly energised to spark anticipation
    lively(enrichSSML(opening.promise)),
    breathPause(),
  ];

  // Deep mode: add an extra pause after the hook to let it settle
  if (tour.tourMode === "deep") {
    ssmlParts.splice(3, 0, pause(600));
  }

  const ssml = wrapSSML(ssmlParts.join(" "));
  return { ssml, plainText };
}

/**
 * Generate closing script
 *
 * Structure (NO exhibit summaries):
 *   1. Narrative return  — revisit the central question
 *   2. Modern connection — link the themes to the visitor's life today
 *   3. Lingering thought — one sentence that stays for days
 *   4. Thank you         — warm, conversational goodbye
 */
export function generateClosingScript(tour: PlannedTour, modeConfig: TourModeConfig): { ssml: string; plainText: string } {
  const { closing } = tour;

  // Quick mode: narrative return + lingering thought + thank you
  if (tour.tourMode === "quick") {
    const plainText = `${closing.narrativeReturn} ${closing.lingeringThought} ${closing.thankyou}`;
    const ssmlParts = [
      measured(enrichSSML(closing.narrativeReturn)),
      pause(600),
      soft(emphasis(enrichSSML(closing.lingeringThought), "moderate")),
      pause(500),
      `<prosody rate="medium">${emphasis(enrichSSML(closing.thankyou), "moderate")}</prosody>`,
      pause(600),
    ];
    return { ssml: wrapSSML(ssmlParts.join(" ")), plainText };
  }

  // Standard / deep closing — full four-part ending
  const arcResolution = tour.emotionalArc?.resolution || "";
  const plainParts = [
    closing.narrativeReturn,
    arcResolution,
    closing.modernConnection,
    closing.lingeringThought,
    closing.thankyou,
  ].filter(Boolean);
  const plainText = plainParts.join(" ");

  const ssmlParts = [
    // 1. Narrative return — contemplative, revisiting the opening question
    contemplative(enrichSSML(closing.narrativeReturn)),
    pause(tour.tourMode === "deep" ? 1500 : 1000),

    // Emotional arc resolution (if available) — the payoff of the journey
    ...(arcResolution ? [
      soft(emphasis(enrichSSML(arcResolution), "moderate")),
      dramaticBeat(),
    ] : []),

    // 2. Modern connection — measured, let the relevance land
    measured(enrichSSML(closing.modernConnection)),
    dramaticBeat(),

    // 3. Lingering thought — soft, the sentence that stays
    // CADENCE FIX: 88% instead of "slow" (~75%) to prevent closing from dragging
    `<prosody rate="88%" volume="soft">${emphasis(enrichSSML(closing.lingeringThought), "strong")}</prosody>`,
    pause(tour.tourMode === "deep" ? 1500 : 1000),

    // 4. Thank you — warm, emphatic, the final human moment
    `<prosody rate="90%">${emphasis(enrichSSML(closing.thankyou), "moderate")}</prosody>`,
    pause(1000),
  ];

  if (tour.tourMode === "deep") {
    ssmlParts.push(pause(1000)); // extra silence at the end
  }

  const ssml = wrapSSML(ssmlParts.join(" "));
  return { ssml, plainText };
}

/**
 * Generate final reflection script - the personal takeaway
 *
 * This is spoken VERY SLOWLY and focuses on:
 * - Universal human themes (not facts)
 * - Meaning over information
 * - Invitation to feel, not to answer
 *
 * GOAL: The user leaves feeling CHANGED, not just informed.
 *
 * SSML strategy:
 *   1. Long silence — let the tour settle
 *   2. Universal theme — x-slow, moderate emphasis, gravity
 *   3. Moment of reflection — whisper-soft, almost private
 *   4. Lasting impression — slow, warm, strong — the final word
 *   5. Extended silence — the resonance after the last note
 */
export function generateFinalReflectionScript(tour: PlannedTour, modeConfig: TourModeConfig): { ssml: string; plainText: string } {
  const { finalReflection } = tour;

  // Quick mode: a single warm takeaway — no extended silences
  if (tour.tourMode === "quick") {
    const plainText = finalReflection.lastingImpression;
    const ssmlParts = [
      pause(600),
      soft(emphasis(enrichSSML(finalReflection.lastingImpression), "moderate")),
      pause(800),
    ];
    return { ssml: wrapSSML(ssmlParts.join(" ")), plainText };
  }

  const plainText = [
    finalReflection.universalTheme,
    finalReflection.momentOfReflection,
    finalReflection.lastingImpression,
  ].join(" ");

  const ssmlParts = [
    // Long silence — let the tour settle before this final moment
    pause(tour.tourMode === "deep" ? 2000 : 1500),

    // Universal theme — contemplative, emphatic, full of gravity
    contemplative(emphasis(enrichSSML(finalReflection.universalTheme), "moderate")),
    pause(tour.tourMode === "deep" ? 1500 : 1200),

    // Moment of reflection — almost whispered, private, intimate
    // CADENCE FIX: x-slow (~60%) was creating a 20+ second drone.
    // 85% + very soft is the gentlest we go — still recognizably human.
    `<prosody rate="85%" volume="x-soft" pitch="-1st">${enrichSSML(finalReflection.momentOfReflection)}</prosody>`,
    pause(tour.tourMode === "deep" ? 1500 : 1000),

    // Lasting impression — warm, strong — the note that lingers
    `<prosody rate="90%">${emphasis(enrichSSML(finalReflection.lastingImpression), "strong")}</prosody>`,

    // Extended silence — the resonance after the last note fades
    pause(tour.tourMode === "deep" ? 3500 : 2500),
  ];

  const ssml = wrapSSML(ssmlParts.join(" "));
  return { ssml, plainText };
}

