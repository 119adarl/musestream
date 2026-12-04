/**
 * Stop Script Generator — generates the complete narration for a single stop.
 * This is part 1: hook, story arc, vivid detail, thinking section.
 * Split from tour-scriptwriter.ts lines 3184-3534.
 */

import type { Language } from "../i18n/languages";
import type { PlannedStop, TourModeConfig, GuideThinking, MeaningLayers } from "../tour-planner";
import type { NarrativePhase } from "../narrative-first-builder";
import type { EmotionalTone, CognitiveLoadProfile, PacingScore } from "@/types/tour";
import { VariationTracker } from "../variation-engine";
import { wrapSSML, enrichSSML, pause, emphasis, slow, soft, contemplative, lively, measured, emotionProsody, phasePause, breathPause, dramaticBeat } from "./ssml";
import { buildAct, type NarrativeAct } from "./reflections";
import { getRelatableTimeAnchor, getYearsAgo, chooseHookType, getStoryHook, generateIntuitionPhrase } from "./story-hooks";
import { getSpatialPhrase } from "./templates";
import { pickStopReflection } from "./reflections";
import { shortenToMaxWords } from "./tour-sections";
import { validateStoryFirst } from "./validation";
import { chooseHookTypeWithTracker, getStoryHookWithTracker, getSpatialPhraseWithTracker, pickStopReflectionWithTracker, generateIntuitionPhraseWithTracker } from "./variation-tracker";
import { generateThinkingSection } from "./guide-thinking";
import { extractVisualDetails, generateMediumStory, buildDimensionObservation, scriptReferencesArtworkMetadata, checkStopGrounding, type GroundingResult } from "./artwork-details";
import { generateLayeredContent } from "./layered-content";
import { pickSilencePrompt, FULL_SILENCE_DURATION_SEC } from "./silence";
import { determinePacingPhase, computePacingScore, trimToWordLimit, PACING_WORD_LIMITS } from "./pacing";
import { applyCognitiveLoadAdjustments } from "./text-naturalization";
import { generateCuratorialPerspective } from "./curatorial";
import { BACK_REFERENCE_PHRASES } from "../tour-memory";
import type { SpokenLayers, ScriptedStop } from "./types";

// Re-export for consumers
export { type NarrativeAct } from "./reflections";
export { type SpokenLayers } from "./types";

export function generateStopScript(
  stop: PlannedStop,
  language: Language,
  modeConfig: TourModeConfig,
  variationTracker?: VariationTracker,
  stopIndex?: number,
  totalStops?: number,
  earlierStopTitles?: string[],
): {
  ssml: string;
  plainText: string;
  durationSec: number;
  spokenLayers: SpokenLayers;
  deeperLayerSSML?: string;
  deeperLayerPlainText?: string;
  pacingScore?: PacingScore;
  groundingResult?: GroundingResult;
} {
  const _stopIdx = stopIndex ?? 0;
  const exhibit = stop.exhibit;
  const title = exhibit.title;
  const artist = exhibit.artist;
  const yearsAgo = getYearsAgo(exhibit.date);
  const tone = stop.emotionalTone;
  const phase = stop.phase;

  // ── Trust & Confidence signals ──────────────────────────────────────
  // TRUST FIX (F1/F2/F3): Read guideConfidence and provenance from the
  // planned stop so narration reflects actual data quality.
  const gc = (stop as { guideConfidence?: { confidenceLevel?: string; spokenHedge?: string; toneMarker?: string } }).guideConfidence;
  const prov = (stop as { provenance?: { type?: string; confidence?: string; sources?: unknown[] } }).provenance;
  const confidenceLevel = gc?.confidenceLevel ?? "confident";
  const spokenHedge = gc?.spokenHedge;
  const provenanceType = prov?.type ?? "general-context";
  const provenanceConfidence = prov?.confidence ?? "medium";
  const isLowTrust = confidenceLevel === "speculative" || confidenceLevel === "open"
    || provenanceType === "general-context" || provenanceConfidence === "low";

  // ── Light treatment flag ────────────────────────────────────────────
  // "Skippable" and "optional" stops deserve less narration — just a
  // hook, surface observation, vivid detail, and a transition.  A real
  // guide doesn't give every painting the full treatment; some get a
  // glance and a sentence. This prevents tour fatigue.
  const isLightTreatment = stop.guideIntuition?.intuitionType === "skippable" || stop.guideIntuition?.intuitionType === "optional";

  // Collect narrative acts (plain + SSML pairs)
  const acts: NarrativeAct[] = [];

  // ══════════════════════════════════════════════════════════════════════════
  // PREAMBLE — optional guide thinking + environment (sets the human tone)
  // Skipped for light-treatment stops to keep them brisk.
  // ══════════════════════════════════════════════════════════════════════════
  if (!isLightTreatment) {
    const thinkingSection = generateThinkingSection(stop, language);
    if (thinkingSection) {
      acts.push(buildAct(
        thinkingSection,
        soft(enrichSSML(thinkingSection)) + breathPause(),
      ));
    }

    if (stop.environmentAdjustments?.acknowledgement) {
      const envText = stop.environmentAdjustments.acknowledgement;
      acts.push(buildAct(
        envText,
        enrichSSML(envText) + breathPause(),
      ));
    }
  }

  // Determine whether we have explicit narrative beats from the engine
  const beats = stop.narrativeBeats;

  // ══════════════════════════════════════════════════════════════════════════
  // CLIMAX PREAMBLE — build tension by referencing the arc (climax only)
  // This ensures masterpieces are presented IN CONTEXT, not as isolated
  // highlights.  The guide explicitly connects back to earlier stops and
  // signals that this is the peak of the story.
  // ══════════════════════════════════════════════════════════════════════════
  if (stop.climaxContext) {
    const ctx = stop.climaxContext;

    // Tension build — reference earlier stops to create continuity.
    // This is the ONE climax preamble act. We do NOT add "why this is
    // the peak" — the SSML prosody shift (slower, deeper, more emphasis)
    // already communicates importance. A real guide doesn't announce
    // "this is the important one." They just slow down.
    // EMOTIONAL CALIBRATION: tension build should feel like a guide
    // pausing thoughtfully, not like a drumroll. Simple measured delivery
    // with a light intake breath — the content creates the connection.
    // CADENCE FIX (C2): Was breathPause(500) + enrichSSML(~350ms inter-sentence)
    // + pause(600) = 1450ms+ padding. Trimmed to 300ms + text + 400ms.
    acts.push(buildAct(
      ctx.tensionBuild,
      pause(300) + measured(enrichSSML(ctx.tensionBuild)) + pause(400),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 1 — HOOK: Why this matters
  // If narrative beats exist, use the engine-generated hook (which is
  // guaranteed to be varied and phase-appropriate).  Otherwise fall back
  // to the legacy hook generator.
  // SSML: dramatic pacing driven by the stop's emotional tone.
  // ══════════════════════════════════════════════════════════════════════════
  if (beats) {
    // Record the hook in the variation tracker for cross-stop deduplication
    if (variationTracker) {
      variationTracker.recordHook(beats.hook.type, beats.hook.text, _stopIdx);
    }
    acts.push(buildAct(
      beats.hook.text,
      emotionProsody(emphasis(enrichSSML(beats.hook.text), "strong"), tone) + phasePause(phase),
    ));
  } else {
    // FALLBACK: No narrative beats available — use template hooks.
    // Use the variation tracker to avoid repeating the same hook type
    // or scaffold pattern across consecutive stops.
    console.warn(`[TourScriptwriter] No narrative beats for "${title}" — using fallback hook`);
    const hookType = variationTracker
      ? chooseHookTypeWithTracker(stop, variationTracker, _stopIdx)
      : chooseHookType(stop);
    // Bias toward observation-grounded hook types when no beats exist
    const preferredType = (hookType === "timeTravel" || hookType === "tension")
      ? "sensory"
      : hookType;
    const storyHook = variationTracker
      ? getStoryHookWithTracker(preferredType, language, variationTracker, _stopIdx, { year: yearsAgo, artist })
      : getStoryHook(preferredType, language, { year: yearsAgo, artist });
    if (variationTracker) {
      variationTracker.recordHook(preferredType, storyHook, _stopIdx);
    }
    acts.push(buildAct(
      storyHook,
      emotionProsody(emphasis(enrichSSML(storyHook), "strong"), tone) + phasePause(phase),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // TRUST HEDGE — Inject spoken uncertainty for low-trust stops (F1/F2 FIX)
  // If the planner assigned a spoken hedge (speculative/open confidence),
  // weave it between the hook and the story arc so the visitor hears
  // calibrated certainty BEFORE the factual narrative begins.
  // Also inject provenance attribution for museum-verified stops (F3 FIX).
  // ══════════════════════════════════════════════════════════════════════════
  if (spokenHedge && isLowTrust && !isLightTreatment) {
    acts.push(buildAct(
      spokenHedge,
      `<prosody rate="94%">${enrichSSML(spokenHedge)}</prosody>` + breathPause(),
    ));
  } else if (provenanceType === "museum-verified" && _stopIdx > 0 && Math.random() < 0.3) {
    // ~30% of museum-verified stops get a brief provenance nod (not overwhelming)
    const museumNods = language === "en"
      ? [
          "This one comes from the museum's own records —",
          "The museum's collection database tells us —",
          "Based on verified museum records —",
        ]
      : language === "es"
        ? [
            "Esto viene de los registros del propio museo —",
            "La base de datos de la colección nos dice —",
          ]
        : [
            "זה מגיע מהרשומות של המוזיאון עצמו —",
            "מאגר הנתונים של המוזיאון מראה —",
          ];
    const nod = museumNods[_stopIdx % museumNods.length];
    acts.push(buildAct(
      nod,
      enrichSSML(nod) + pause(200),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 2 — STORY ARC: Build the narrative (surface → human context)
  // The layered content system provides surface (what it is) and human
  // (what it reveals about people). We weave them into a rising arc.
  // SSML: moderate pace for surface, slower + softer for human layer.
  // ══════════════════════════════════════════════════════════════════════════
  const layeredContent = generateLayeredContent(stop, language);
  const { surface, human } = stop.meaningLayers;
  let surfaceText = layeredContent.mainScript.split(human.text)[0]?.trim() || surface.text;
  let humanText = human.text;

  // ── Cognitive load regulation ──────────────────────────────────────────
  // If the stop is concept-heavy, simplify terminology and inject metaphors
  // BEFORE the text enters the SSML enrichment pipeline.
  const cogProfile = stop.cognitiveLoadProfile;
  const isConceptHeavy = cogProfile && cogProfile.conceptDensity >= 3;
  if (isConceptHeavy) {
    surfaceText = applyCognitiveLoadAdjustments(surfaceText, cogProfile);
    humanText = applyCognitiveLoadAdjustments(humanText, cogProfile);
  }

  // Surface layer — measured delivery with a breathing pause before the turn
  // Concept-heavy stops get slower pacing to let ideas land.
  // TRUST FIX (F2): Low-trust stops get a slightly more deliberate pace
  // to signal "I'm thinking about what I'm saying" rather than rapid authority.
  const surfaceRate = isConceptHeavy && cogProfile.adjustments.includes("slow-pacing")
    ? "92%"
    : isLowTrust
      ? "94%"
      : "98%";
  acts.push(buildAct(
    surfaceText,
    `<prosody rate="${surfaceRate}">${enrichSSML(surfaceText)}</prosody>` + breathPause(),
  ));

  // Human layer — slower, emotion-coloured, with a dramatic beat after
  // Light-treatment stops skip the human layer; just surface + detail is enough.
  if (!isLightTreatment) {
    acts.push(buildAct(
      humanText,
      emotionProsody(enrichSSML(humanText), tone) + dramaticBeat(),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 2b — CONFLICT / TWIST: Deepens the inquiry
  // This is new in the narrative engine — every stop has a conflict or
  // twist that prevents it from being a flat fact recitation.
  // SSML: measured delivery with emphasis for impact.
  // Light-treatment stops skip conflict entirely.
  // ══════════════════════════════════════════════════════════════════════════
  // EMOTIONAL CALIBRATION: The narrative conflict/twist should feel like a
  // guide raising an eyebrow, not delivering a verdict. Measured delivery
  // is enough — no dramatic beat.
  // CADENCE FIX (C1): Previous act ends with dramaticBeat (800ms). Adding
  // breathPause (500ms) here creates 1300ms dead air. The dramaticBeat
  // already serves as the transition breath, so we start directly.
  if (beats?.conflict?.text && !isLightTreatment) {
    // TRUST FIX (F5): If the stop also has a curated conflict with an
    // uncertaintyPhrase (from the conflict engine), append it to the
    // conflict act so scholarly uncertainty is explicitly spoken.
    const curatedConflict = (stop as { conflict?: { uncertaintyPhrase?: string } }).conflict;
    let conflictText = beats.conflict.text;
    if (curatedConflict?.uncertaintyPhrase) {
      conflictText = `${conflictText} ${curatedConflict.uncertaintyPhrase}`;
    }
    acts.push(buildAct(
      conflictText,
      measured(enrichSSML(conflictText)) + pause(400),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 3 — VIVID DETAIL: The one thing to see
  // Sometimes prefixed with "Notice this" spatial language, sometimes
  // delivered directly. A real guide doesn't always say "look here" —
  // sometimes they just describe and your eye follows.
  // ══════════════════════════════════════════════════════════════════════════
  const vividDetailShort = shortenToMaxWords(stop.vividDetail, 15);
  // 50% spatial prefix, 50% direct delivery for variety
  const useSpatialPrefix = Math.random() > 0.5;
  const spatialPhrase = variationTracker
    ? getSpatialPhraseWithTracker("noticeThis", language, variationTracker, _stopIdx)
    : getSpatialPhrase("noticeThis", language);
  const detailText = useSpatialPrefix
    ? `${spatialPhrase} ${vividDetailShort}.`
    : `${vividDetailShort}.`;

  acts.push(buildAct(
    detailText,
    emphasis(enrichSSML(detailText), "moderate") + pause(600),
  ));

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 3a+ — ARTWORK-GROUNDED DETAILS: Real metadata from the exhibit
  // Extracts specific visual observations from the artwork's description
  // and weaves the medium into a human story. This is what separates
  // a generic narration from one that feels like it's ABOUT THIS artwork.
  // Only included for non-light-treatment stops.
  // ══════════════════════════════════════════════════════════════════════════
  if (!isLightTreatment) {
    // 1) Visual details from description — pick the best one
    const visualDetails = extractVisualDetails(exhibit);
    if (visualDetails.length > 0) {
      // Pick one visual detail (rotate by stop index for variety)
      const selectedDetail = visualDetails[_stopIdx % visualDetails.length];
      const visualPhrase = variationTracker
        ? getSpatialPhraseWithTracker("noticeThis", language, variationTracker, _stopIdx)
        : getSpatialPhrase("noticeThis", language);
      const visualDetailText = `${visualPhrase} ${selectedDetail}.`;
      acts.push(buildAct(
        visualDetailText,
        breathPause() + enrichSSML(visualDetailText) + pause(400),
      ));
    }

    // 2) Medium story — weave the material into a human narrative
    const mediumStory = generateMediumStory(exhibit);
    if (mediumStory) {
      acts.push(buildAct(
        mediumStory,
        breathPause() + soft(enrichSSML(mediumStory)) + pause(500),
      ));
    }

    // 3) Dimension observation — scale awareness
    const dimObs = buildDimensionObservation(exhibit);
    if (dimObs && !mediumStory) {
      // Only add dimension observation if we didn't already add a medium story
      // (to avoid over-stuffing the narration)
      acts.push(buildAct(
        dimObs,
        enrichSSML(dimObs) + pause(400),
      ));
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 3b — NARRATIVE CONNECTION: Tie this stop to the central question
  // Explicitly weaves the central narrative thread so the tour feels
  // like one story, not a list of unrelated stops.
  // For CLIMAX stops: use the question payoff (stronger, more conclusive).
  // SSML: lively pacing to signal momentum and continuity.
  // ══════════════════════════════════════════════════════════════════════════
  // Light-treatment stops skip narrative connection and reflection — just
  // the detail and then move on. Only essential/linger/hidden-gem stops
  // earn the full arc.
  if (!isLightTreatment) {
    if (stop.climaxContext?.questionPayoff) {
      // Climax: the question finds its strongest answer here
      const payoff = stop.climaxContext.questionPayoff;
      // EMOTIONAL CALIBRATION: The payoff should land with weight, not
      // theatrical force. Measured delivery + moderate emphasis is enough.
      // The words do the work; stacking strong emphasis + emotion prosody
      // + 1500ms dramatic beat overproduces the moment.
      acts.push(buildAct(
        payoff,
        breathPause() + measured(emphasis(enrichSSML(payoff), "moderate")) + pause(800),
      ));
    } else if (beats?.connection) {
      acts.push(buildAct(
        beats.connection.text,
        breathPause() + lively(enrichSSML(beats.connection.text)) + pause(400),
      ));
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 3c — GENUINE CONFLICT: Art-historical debate or ethical tension
  // Per AGENTS.md rule #8, tours MUST include genuine conflict. When the
  // planner has assigned a conflict (from the conflict engine), the guide
  // presents the tension using the required AGENTS.md phrases:
  //   - "Scholars still disagree about..."
  //   - "This raises an uncomfortable question..."
  //   - "Not everyone sees it this way..."
  //   - "The debate continues to this day..."
  // The guide NEVER takes sides — presents multiple perspectives.
  // Only included on non-light-treatment stops with a conflict assignment.
  // ══════════════════════════════════════════════════════════════════════════
  // TRUST FIX (F15): Ethical provenance note for contested objects
  // Even in standard tours (not decolonial mode), if the exhibit description
  // contains provenance-sensitive keywords, add a brief ethical note.
  // This only fires when no explicit conflict is assigned (so it doesn't
  // double up with the conflict engine's output).
  if (!stop.conflict && !isLightTreatment) {
    const desc = (exhibit.description || "").toLowerCase() + " " + (exhibit.significance || "").toLowerCase();
    const provenanceKeywords = /\b(looted|stolen|repatriat|colonial|seized|contested|disputed|excavat|removed from|taken from)\b/i;
    if (provenanceKeywords.test(desc)) {
      const ethicalNotes: Record<string, string[]> = {
        en: [
          "There's a conversation happening about how this object arrived here. It's worth knowing that its journey may not have been straightforward.",
          "The story of how this ended up in a museum is more complicated than the label suggests. Not everyone agrees it should be here.",
          "This object's path to this museum involves questions about cultural ownership that are still being debated today.",
        ],
        es: [
          "Hay una conversación sobre cómo este objeto llegó aquí. Su camino puede no haber sido directo.",
        ],
        he: [
          "יש שיחה מתמשכת על איך החפץ הזה הגיע לכאן. הדרך שלו לא הייתה פשוטה.",
        ],
      };
      const lang = language || "en";
      const pool = ethicalNotes[lang] || ethicalNotes.en;
      const ethicalText = pool[_stopIdx % pool.length];
      acts.push(buildAct(
        ethicalText,
        breathPause() + soft(enrichSSML(ethicalText)) + pause(500),
      ));
    }
  }

  if (stop.conflict && !isLightTreatment) {
    const conflictNarration = stop.conflict.narration;
    const uncertainty = stop.conflict.uncertaintyAcknowledgment;

    // Build the conflict section: narration + uncertainty acknowledgment
    const conflictText = `${conflictNarration} ${uncertainty}`;
    // EMOTIONAL CALIBRATION: Conflict and uncertainty should feel
    // conversational, not staged. measured delivery for the narration,
    // natural breath pause, then the uncertainty in a softer register.
    // No dramatic beat — the tension in the words is enough.
    acts.push(buildAct(
      conflictText,
      breathPause() + measured(enrichSSML(conflictNarration)) +
      pause(600) + soft(enrichSSML(uncertainty)) + pause(500),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 4 — REFLECTION: Conclusion that lands the meaning
  // When narrative beats are present, use the engine's reflection which
  // is tailored to the phase and bridges to the next stop.
  // Otherwise fall back to the legacy reflection picker.
  // Skipped entirely in "quick" mode OR for light-treatment stops.
  // ══════════════════════════════════════════════════════════════════════════
  if (modeConfig.includeReflectionAct && !isLightTreatment) {
    if (beats?.reflection) {
      if (variationTracker) {
        variationTracker.record("reflection", beats.reflection.text, _stopIdx);
      }
      acts.push(buildAct(
        beats.reflection.text,
        contemplative(emphasis(enrichSSML(beats.reflection.text), "moderate")) + pause(1000),
      ));
    } else {
      const reflection = variationTracker
        ? pickStopReflectionWithTracker(phase, language, variationTracker, _stopIdx)
        : pickStopReflection(phase, language);
      acts.push(buildAct(
        reflection,
        contemplative(emphasis(enrichSSML(reflection), "moderate")) + pause(1000),
      ));
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // IMAGINATION PROMPT — brief, optional invitation to imagine a sound,
  // past scene, or human moment.  2–3 per tour.  Delivered softly so the
  // visitor can engage or let it drift past.
  // Never on light-treatment stops — keep those brisk.
  // ══════════════════════════════════════════════════════════════════════════
  if (stop.imaginationPrompt && !isLightTreatment) {
    const imgPrompt = stop.imaginationPrompt.spokenPrompt;
    acts.push(buildAct(
      imgPrompt,
      breathPause() + soft(enrichSSML(imgPrompt)) + pause(1200),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // FULL INTENTIONAL SILENCE (AGENTS.md Rule #9)
  // When the planner marks this stop for full silence, the guide speaks
  // an approved silence prompt and then goes completely quiet for 5-10
  // seconds. The [SILENCE: X seconds] marker in the SSML will be converted
  // to actual silent audio by the TTS pipeline.
  // ══════════════════════════════════════════════════════════════════════════
  if (stop.hasFullSilence) {
    const silencePromptText = pickSilencePrompt(language, _stopIdx);
    const silenceDuration = FULL_SILENCE_DURATION_SEC;

    // For first-timers: explain that a silence is coming so they
    // don't think the app crashed. Add a brief "your audio is fine"
    // preamble before the silence prompt.
    const preamble = language === "en"
      ? "Here's something I want to try. I'm going to stop talking for a few seconds. Your audio isn't broken — this is on purpose. Just look at what's in front of you and form your own impression. "
      : "";

    // The prompt is spoken softly, then total silence follows
    acts.push(buildAct(
      `${preamble}${silencePromptText} [SILENCE: ${silenceDuration} seconds]`,
      breathPause() +
      (preamble ? `${enrichSSML(preamble)}${pause(400)}` : "") +
      `<prosody rate="88%" volume="soft">${enrichSSML(silencePromptText)}</prosody>` +
      pause(800) +
      `[SILENCE: ${silenceDuration} seconds]`,
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // TRUST REFRESH — Mid-tour credibility reminder (FIX F10)
  // The opening credibility disclaimer fades from memory by stop 5-6.
  // At the midpoint (~40-60% of tour), inject a brief, natural trust
  // refresher that reminds the visitor of data provenance without being
  // preachy. Only fires once per tour (use stop index targeting).
  // ══════════════════════════════════════════════════════════════════════════
  const _tStops = totalStops ?? 8;
  const _progress = _stopIdx / _tStops;
  if (_progress >= 0.4 && _progress <= 0.6 && _stopIdx % 3 === 0 && !isLightTreatment) {
    const refreshPhrases: Record<string, string[]> = {
      en: provenanceType === "museum-verified"
        ? [
            "Just a quick note — what I've been sharing comes from the museum's own collection data. I'll always tell you when I'm less certain.",
            "By the way, the details I'm giving you come from verified museum records. I'll flag it when I'm working from general knowledge instead.",
          ]
        : provenanceType === "web-sourced"
          ? [
              "I want to be transparent — some of what I'm sharing is drawn from published sources, not directly from the museum's database. I'll flag when I'm less certain.",
              "Quick honesty check — my knowledge of this collection comes from published sources. For the most authoritative details, the museum's own signage is your best bet.",
            ]
          : [
              "I should be upfront — I'm working from general knowledge here, not the museum's own records. I'll always tell you when I'm less sure about something.",
              "A note of transparency — for this part of the tour, I'm drawing on general art historical knowledge. When specifics matter, check the museum's own labels.",
            ],
      es: [
        "Una nota rápida — parte de lo que comparto viene de conocimiento general. Te diré cuando esté menos seguro.",
      ],
      he: [
        "הערה קצרה — חלק ממה שאני משתף מבוסס על ידע כללי. אגיד לך כשאני פחות בטוח.",
      ],
    };
    const lang = language || "en";
    const pool = refreshPhrases[lang] || refreshPhrases.en;
    const refreshText = pool[_stopIdx % pool.length];
    acts.push(buildAct(
      refreshText,
      `<prosody rate="96%">${enrichSSML(refreshText)}</prosody>` + pause(400),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // EPILOGUE — optional enrichment layers (curator insight, intuition,
  // closing loop, transition). These follow the 4-act core.
  // ══════════════════════════════════════════════════════════════════════════

  // Curator insight (rare insider knowledge)
  if (stop.curatorInsight) {
    const { leadIn, content, interpretationLabel } = stop.curatorInsight;
    let insightText = `${leadIn} ${content}`;
    if (interpretationLabel) insightText += ` ${interpretationLabel}`;

    acts.push(buildAct(
      insightText,
      breathPause() + measured(enrichSSML(insightText)) + pause(500),
    ));
  }

  // Curatorial perspective (why this object is displayed here / alongside others)
  // This is injected by writeScripts() via a marker flag on selected stops.
  if ((stop as PlannedStop & { _hasCuratorialPerspective?: boolean })._hasCuratorialPerspective) {
    const curatorialText = generateCuratorialPerspective(language);
    acts.push(buildAct(
      curatorialText,
      breathPause() + measured(enrichSSML(curatorialText)) + pause(600),
    ));
  }

  // Guide intuition (spoken naturally, not as options)
  const intuitionPhrase = variationTracker
    ? generateIntuitionPhraseWithTracker(stop, language, variationTracker, _stopIdx)
    : generateIntuitionPhrase(stop, language);
  if (intuitionPhrase) {
    acts.push(buildAct(
      intuitionPhrase,
      breathPause() + soft(enrichSSML(intuitionPhrase)) + breathPause(),
    ));
  }

  // Closing loop (every 2-3 stops — summarise and reframe)
  // Never on light-treatment stops.
  if (stop.closingLoop && !isLightTreatment) {
    const { emergingSummary, themeReframe, lookAhead } = stop.closingLoop;
    let loopPlain = `${emergingSummary} ${themeReframe}`;
    let loopSSML =
      breathPause()
      + measured(enrichSSML(emergingSummary)) + pause(400)
      + emphasis(enrichSSML(themeReframe), "moderate") + pause(400);
    if (lookAhead) {
      loopPlain += ` ${lookAhead}`;
      loopSSML += lively(enrichSSML(lookAhead)) + breathPause();
    }
    acts.push(buildAct(loopPlain, loopSSML));
  }

  // Transition to next stop
  if (stop.transitionToNext) {
    const transitionShort = shortenToMaxWords(stop.transitionToNext, 12);
    if (variationTracker) {
      variationTracker.record("transition", transitionShort, _stopIdx);
    }
    acts.push(buildAct(
      transitionShort,
      breathPause() + lively(enrichSSML(transitionShort)),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // STRUCTURAL ENTROPY (R3) — Vary the act ordering across stops
  // ══════════════════════════════════════════════════════════════════════════
  //
  // The default assembly order is: Preamble → Hook → Story → Detail → Reflection.
  // A repeat visitor recognises this sequence within 2-3 tours.
  //
  // Structural variations (applied ~30% of the time, never on stop 0):
  //   "detail-first":    Move vivid detail before the story arc — the visitor
  //                      is invited to look first, then hear the story.
  //   "reflection-wrap": Move reflection to immediately after the hook —
  //                      creates a bookend structure (meaning → evidence → meaning).
  //
  // Preamble (thinking + environment) and epilogue (curator, transition) are
  // never moved — they anchor the beginning and end.
  if (_stopIdx > 0 && !isLightTreatment && acts.length >= 5) {
    const variationRoll = Math.random();
    if (variationRoll < 0.15) {
      // "detail-first": swap the detail act (typically index 3-4) with the
      // story surface act (typically index 2). Find them by content length
      // heuristic: detail acts are shorter (<20 words), story acts are longer.
      const coreStart = stop.climaxContext ? 2 : 1; // skip preamble + climax-pre
      const hookIdx = coreStart; // first core act = hook
      const storyIdx = hookIdx + 1;
      const detailIdx = storyIdx + 2; // skip story surface + human layer
      if (detailIdx < acts.length && storyIdx < acts.length) {
        const detailAct = acts[detailIdx];
        acts.splice(detailIdx, 1);
        acts.splice(storyIdx, 0, detailAct);
      }
    } else if (variationRoll < 0.30) {
      // "reflection-wrap": move the last core act (reflection) to right after
      // the hook, creating: Hook → Reflection → Story → Detail.
      const lastCoreIdx = acts.length - 1; // last act before epilogue
      // Only if the last act looks like a reflection (short, < 25 words)
      const lastAct = acts[lastCoreIdx];
      if (lastAct && lastAct.plainText.split(/\s+/).length < 25) {
        const coreStart = stop.climaxContext ? 2 : 1;
        const insertAfter = coreStart + 1; // after hook
        acts.splice(lastCoreIdx, 1);
        if (insertAfter < acts.length) {
          acts.splice(insertAfter, 0, lastAct);
        }
      }
    }
    // else: ~70% keep the standard order
  }

  // ══════════════════════════════════════════════════════════════════════════
  // COMPOSE FINAL OUTPUT
  // ══════════════════════════════════════════════════════════════════════════

  // Story-first validation (before optional deep layer, which always comes last)
  const firstPlain = acts[0]?.plainText || "";
  const validation = validateStoryFirst(firstPlain, title, language);
  if (!validation.isValid) {
    console.warn(`[TourScriptwriter] Story-first violation: "${firstPlain}"`);
    console.warn(`[TourScriptwriter] Issue: ${validation.reason}`);
  }

  // Build optional deeper layer script with richer SSML.
  // In "deep" mode the deeper layer is folded into the main script
  // so visitors don't have to opt-in; in other modes it stays optional.
  let deeperLayerSSML: string | undefined;
  let deeperLayerPlainText: string | undefined;

  if (layeredContent.deeperScript) {
    if (modeConfig.autoIncludeDeeperLayers) {
      // Deep mode: inline the deeper layer directly into the main acts
      acts.push(buildAct(
        layeredContent.deeperScript,
        breathPause() + emotionProsody(enrichSSML(layeredContent.deeperScript), tone) + pause(600),
      ));
    } else {
      // Standard / quick: keep it as a separate optional script
      deeperLayerPlainText = layeredContent.deeperScript;
      deeperLayerSSML = wrapSSML([
        pause(400),
        emotionProsody(enrichSSML(layeredContent.deeperScript), tone),
        pause(500),
      ].join(" "));
    }
  }

  // Re-compose after potential deep-mode insertion
  let finalPlainText = acts.map(a => a.plainText).join(" ");
  let finalSSML = wrapSSML(acts.map(a => a.ssml).join(" "));

  // ══════════════════════════════════════════════════════════════════════════
  // PACING ENFORCEMENT (AGENTS.md Rule #8)
  // Trim scripts that exceed the phase word-count limit.
  // Opening stops must be short; middle stops can be rich; closing stays focused.
  // ══════════════════════════════════════════════════════════════════════════
  let pacingScoreResult: PacingScore | undefined;
  const _totalStops = totalStops ?? 8; // reasonable default if not provided
  const _earlierTitles = earlierStopTitles ?? [];

  if (totalStops !== undefined) {
    const phase = determinePacingPhase(_stopIdx, _totalStops);
    const limits = PACING_WORD_LIMITS[phase];
    const currentWordCount = finalPlainText.split(/\s+/).filter((w: string) => w.length > 0).length;

    if (currentWordCount > limits.max) {
      // Trim the plain text to fit the word limit
      finalPlainText = trimToWordLimit(finalPlainText, limits.max);
      // Regenerate SSML from trimmed plain text (strip old SSML, re-enrich)
      finalSSML = wrapSSML(enrichSSML(finalPlainText));
      console.log(
        `[TourScriptwriter] Pacing trim: stop ${_stopIdx + 1} (${phase}) ${currentWordCount} → ${finalPlainText.split(/\s+/).length} words (max ${limits.max})`,
      );
    }

    // Compute pacing score
    pacingScoreResult = computePacingScore(
      finalPlainText,
      _stopIdx,
      _totalStops,
      _earlierTitles,
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // STOP-LEVEL GROUNDING ENFORCEMENT
  // Every stop script MUST cite at least one concrete object attribute from
  // source data (material, visual detail, artist, period, culture, date).
  // If the composed script fails grounding, attempt a rescue injection
  // before marking the stop as ungrounded.
  // ══════════════════════════════════════════════════════════════════════════

  const groundingCheck = checkStopGrounding(finalPlainText, exhibit);
  let groundingPassed = groundingCheck.grounded;

  if (!groundingPassed) {
    // Rescue attempt: inject a grounding sentence from available data
    let rescueSentence: string | undefined;

    if (exhibit.medium) {
      rescueSentence = `This is ${exhibit.medium}${exhibit.artist ? `, by ${exhibit.artist}` : ""}.`;
    } else if (exhibit.artist) {
      rescueSentence = `This was created by ${exhibit.artist}${exhibit.date ? `, around ${exhibit.date}` : ""}.`;
    } else if (exhibit.date) {
      rescueSentence = `This dates to ${exhibit.date}.`;
    } else if (exhibit.culture) {
      rescueSentence = `This comes from the ${exhibit.culture} tradition.`;
    }

    if (rescueSentence) {
      finalPlainText = `${finalPlainText} ${rescueSentence}`;
      finalSSML = wrapSSML(`${acts.map(a => a.ssml).join(" ")} ${enrichSSML(rescueSentence)}`);

      const rescueCheck = checkStopGrounding(finalPlainText, exhibit);
      groundingPassed = rescueCheck.grounded;

      console.warn(
        `[StopGrounding] Stop "${title}" was ungrounded — injected rescue sentence. ` +
        `Result: ${rescueCheck.summary}`,
      );
    } else {
      console.error(
        `[StopGrounding] Stop "${title}" FAILED grounding with no rescue possible. ` +
        `${groundingCheck.summary}`,
      );
    }
  }

  const finalWordCount = finalPlainText.split(/\s+/).length;
  const finalDurationSec = Math.round((finalWordCount / 150) * 60);

  // Record the full script for n-gram analysis
  if (variationTracker) {
    variationTracker.recordScript(finalPlainText);
  }

  return {
    ssml: finalSSML,
    plainText: finalPlainText,
    durationSec: Math.max(finalDurationSec, 30),
    spokenLayers: layeredContent.spokenLayers,
    deeperLayerSSML,
    deeperLayerPlainText,
    pacingScore: pacingScoreResult,
    groundingResult: groundingCheck.grounded ? groundingCheck : checkStopGrounding(finalPlainText, exhibit),
  };
}

/**
 * Validate that the first sentence is STORY-FIRST (no object name or gallery)
 */
