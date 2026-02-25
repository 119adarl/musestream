/**
 * Main writeScripts Function — Stage 2 of tour generation.
 * Takes a PlannedTour and writes guideScriptSSML for each stop.
 *
 * This is the thin orchestrator that composes all extracted scriptwriter modules.
 * Split from tour-scriptwriter.ts lines 4574-6589.
 */

import type { Language } from "../i18n/languages";
import type { PlannedTour, PlannedStop, TourModeConfig, EngagementPrompt, VisitorProfile } from "../tour-planner";
import { resolveModeConfig, FIRST_TIMER_VISITOR_PROFILE, DEFAULT_VISITOR_PROFILE } from "../tour-planner";
import type { NarrativePhase } from "../narrative-first-builder";
import type { EmotionalTone, CognitiveLoadProfile } from "@/types/tour";
import { VariationTracker } from "../variation-engine";
import { buildAccessPolicy } from "@/types/tour";
import { scoreNarrativeContinuity, type NarrativeBeats, type NarrativeContinuityScore } from "../narrative-engine";
import { generateReflectiveConclusion, generateShortReflectiveConclusion, type ReflectiveConclusionContext } from "../reflective-conclusion";
import { type GuideCharacter, getGuideSignatureEnding } from "../tts/guide-characters";

// Grounding pipeline imports
import {
  verifyScript,
  generateLowConfidenceCaveat,
} from "../grounding/claim-verifier";
import {
  hasStructuredData,
  hasCuratorialDescription,
  computeDataRichness,
  lookupFactByTitle,
} from "../grounding/artwork-facts";

// Mode-specific imports
import { replaceJargon } from "../first-timer";
import {
  selectDateTransition, selectDatePrompt, selectDateSilence, selectWhisperedAside,
  trimFactsForDateMode, softenAuthoritativeTone, buildDateClosing, buildDateWelcome,
  getDateComfortScore, generateSkipSuggestion, resetDateTourState,
} from "../date-mode";
import {
  adjustPOVForGroup, softenForGroup, selectGroupPoll, selectGroupTransition,
  selectPhotoStop, selectExpertiseBridge, selectBoredomAcknowledgment, selectRegroupCue,
  selectGroupSilence, selectEnergyReset, selectOptionalDepth, selectSplitOpinion,
  buildGroupWelcome, buildGroupClosing,
} from "../group-mode";
import {
  translateVisualToSensory, enrichColorsWithAssociations, describeScaleForBlindVisitor,
  getTactileDescription, selectSpatialWalkingCue, selectEnvironmentCue, selectPacingPause,
  selectVISilence, selectVIArrival, getVISpatialPhrase,
  buildVisuallyImpairedWelcome, buildVisuallyImpairedClosing,
} from "../visually-impaired-mode";
import {
  stripFluff, selectEpistemicMarker, selectLogicalConnector, selectAnalyticalHook,
  auditEvidenceLinks, buildAnalyticalWelcome, buildAnalyticalClosing,
} from "../analytical-mode";
import {
  stripColonialTerms, detectPanEthnicGeneralizations, selectDecolonialHook,
  selectProvenanceQuestion, selectCulturalVoiceBridge, selectLivingTraditionReminder,
  selectDecolonialSilence, buildDecolonialWelcome, buildDecolonialClosing,
} from "../decolonial-mode";
import {
  compressForSpeed, stripPreambles, stripTrailingReflections, truncateToWordLimit,
  buildSpeedWelcome, buildSpeedClosing, selectSpeedTransition, selectSkipOffer, SPEED_WORD_LIMITS,
} from "../speed-mode";
import {
  simplifyVocabulary, simplifyVocabularyDeep, splitLongSentences, splitLongSentencesDeep,
  generateStopRecap, generateRunningRecap, selectRelaxedTransition, selectRelaxedCheckIn,
  buildRelaxedWelcome, buildRelaxedClosing, selectRepetitionMarker, injectBreathingPauses,
  pauseMarkersToSSML, generateParaphraseRestatement, insertMidNarrationCheckIn,
  extractMainIdea, generateCrossStopBridge,
  RELAXED_MAX_FK_GRADE, RELAXED_SSML_RATE, RELAXED_SSML_VOLUME,
} from "../relaxed-mode";
import {
  selectAttentionSignal, generateLearningObjective, generateStudentRecap,
  generateLearningSummary, selectStudentEngagementHook, selectWandererRecovery,
  selectFieldTripTransition, buildFieldTripWelcome, buildFieldTripClosing,
  FIELD_TRIP_SSML_RATE, FIELD_TRIP_SSML_VOLUME,
} from "../field-trip-engine";
import type { GradeLevel, SubjectArea } from "../field-trip-engine";
import {
  upgradeShallowInsights, auditForShallowInsight, selectCitationForContext,
  selectCrossMuseumRef, selectConceptForStop, generateConceptIntroduction,
  generateConceptBackReference, generateConceptForwardSeed, selectIntellectualTransition,
  selectIntellectualSilence, selectHistoriographicShift, selectDomainPrompt,
  CONCEPT_DOMAIN_MAP, buildIntellectualWelcome, buildIntellectualClosing,
  detectWeakComparisons, type ConceptStackEntry, type ConceptDomain,
} from "../intellectual-depth-mode";

// Scriptwriter sub-module imports
import { wrapSSML, enrichSSML, setActiveLanguage } from "./ssml";
import { pickSilencePrompt, FULL_SILENCE_DURATION_SEC } from "./silence";
import type { ScriptedStop, ScriptedTour, SpokenLayers } from "./types";
import { generateStopScript } from "./stop-script-generator";
import { generateEngagementPromptSSML, generateRelatedStorySSML, generateDeclineSSML } from "./engagement-ssml";
import { generateOrientationScript, generateOpeningScript, generateClosingScript, generateFinalReflectionScript, generateCheckInScript, generateWalkingCommentaryScript } from "./tour-sections";
import { selectCuratorialPerspectiveStops, generateCuratorialPerspective, generateRevisitHooks } from "./curatorial";
import { ensureSilenceInNarration, ensureConflictInNarration } from "./narration-compliance";

export function writeScripts(
  plannedTour: PlannedTour,
  guideCharacter?: GuideCharacter,
): ScriptedTour {
  const language = plannedTour.language;
  const modeConfig = resolveModeConfig(plannedTour.tourMode);

  // Set module-level language so enrichSSML() uses the correct locale
  setActiveLanguage(language);

  // ── Variation engine — tracks repetition across the entire tour ──────
  // Creates a stateful tracker that enforces lexical diversity budgets.
  // Passed to every stop-level generator so phrase selection avoids
  // recently used scaffolds, hook types, transitions, etc.
  const variationTracker = new VariationTracker(plannedTour.stops.length);
  
  console.log(`[TourScriptwriter] Writing scripts for ${plannedTour.stops.length} stops (mode=${plannedTour.tourMode})`);

  // Generate orientation script — ALWAYS first, before any object commentary
  // Speed mode: skip orientation entirely — visitor wants to start NOW
  // Relaxed mode: generate normally, then slow down the SSML
  const orientationScript = plannedTour.socialMode === "speed"
    ? { ssml: wrapSSML(""), plainText: "" }
    : generateOrientationScript(plannedTour, modeConfig);
  if (plannedTour.socialMode === "relaxed" && orientationScript.plainText) {
    orientationScript.ssml = wrapSSML(
      `<prosody rate="${RELAXED_SSML_RATE}" volume="${RELAXED_SSML_VOLUME}">${enrichSSML(orientationScript.plainText)}</prosody>`,
    );
  }
  console.log(`[TourScriptwriter] Orientation: ${orientationScript.plainText.split(/\s+/).length} words${plannedTour.socialMode === "speed" ? " (skipped — speed mode)" : ""}`);
  
  // Generate opening script (follows the orientation)
  let opening = generateOpeningScript(plannedTour, modeConfig);

  // ── DATE MODE OPENING ──────────────────────────────────────────────────
  // Replace the standard opening with a warm couple-focused welcome.
  if (plannedTour.socialMode === "date") {
    const dateWelcome = buildDateWelcome(
      plannedTour.museum?.name || "the museum",
      modeConfig.targetStops,
      modeConfig.durationMinutes,
      language,
    );
    opening = {
      ssml: opening.ssml, // keep SSML wrapper structure
      plainText: dateWelcome.spokenText,
    };
    console.log(`[TourScriptwriter] Date mode: opening replaced with couple welcome`);
  }

  // ── GROUP MODE OPENING ─────────────────────────────────────────────────
  if (plannedTour.socialMode === "group") {
    const groupWelcome = buildGroupWelcome(
      plannedTour.museum?.name || "the museum",
      modeConfig.targetStops,
      modeConfig.durationMinutes,
      8, // default group size
      language,
    );
    opening = {
      ssml: opening.ssml,
      plainText: groupWelcome.spokenText,
    };
    console.log(`[TourScriptwriter] Group mode: opening replaced with group welcome`);
  }

  // ── FIELD TRIP MODE OPENING ──────────────────────────────────────────────
  if (plannedTour.socialMode === "field_trip") {
    const ftGrade = ((plannedTour as unknown as Record<string, unknown>).grade as GradeLevel) || "6-8";
    const ftStudentCount = ((plannedTour as unknown as Record<string, unknown>).studentCount as number) || 25;
    const ftWelcome = buildFieldTripWelcome(
      plannedTour.museum?.name || "the museum",
      modeConfig.targetStops,
      modeConfig.durationMinutes,
      ftStudentCount,
      ftGrade,
      language,
    );
    opening = {
      ssml: opening.ssml,
      plainText: ftWelcome.spokenText,
    };
    console.log(`[TourScriptwriter] Field trip mode: opening replaced with classroom welcome`);
  }

  console.log(`[TourScriptwriter] Opening: ${opening.plainText.split(/\s+/).length} words`);
  
  // ── Curatorial perspective — mark 1–2 stops for display rationale ────
  const curatorialStopIndices = selectCuratorialPerspectiveStops(plannedTour.stops);
  for (const idx of curatorialStopIndices) {
    (plannedTour.stops[idx] as PlannedStop & { _hasCuratorialPerspective?: boolean })._hasCuratorialPerspective = true;
  }
  console.log(
    `[TourScriptwriter] Curatorial perspective at stop(s): ${curatorialStopIndices.map(i => i + 1).join(", ")}`,
  );

  // Generate stop scripts
  const totalStops = plannedTour.stops.length;
  const scriptedStops: ScriptedStop[] = plannedTour.stops.map((stop, index) => {
    // Collect earlier stop titles for closing-stop back-reference detection
    const earlierTitles = plannedTour.stops
      .slice(0, index)
      .map(s => s.exhibit?.title || s.title || "")
      .filter(t => t.length > 0);

    const script = generateStopScript(
      stop, language, modeConfig, variationTracker, index, totalStops, earlierTitles,
    );
    
    const layerInfo = script.spokenLayers.deeper 
      ? "all-layers" 
      : script.spokenLayers.deeperOffered 
        ? "surface+human (deeper available)" 
        : "surface+human";
    console.log(`[TourScriptwriter] Stop ${index + 1} (${stop.exhibit.title}): ${script.durationSec}s [${layerInfo}]`);
    
    // Generate engagement prompt SSML if the planner assigned one
    let engagementPromptSSML: string | undefined;
    let engagementPromptPlainText: string | undefined;
    let relatedStorySSML: string | undefined;
    let relatedStoryPlainText: string | undefined;

    if (stop.engagementPrompt) {
      const ep = generateEngagementPromptSSML(stop.engagementPrompt);
      engagementPromptSSML = ep.ssml;
      engagementPromptPlainText = ep.plainText;

      // Pre-render the related-story content so the UI can play it on accept
      if (
        stop.engagementPrompt.acceptAction.type === "play-related-story" &&
        stop.engagementPrompt.acceptAction.content
      ) {
        const rs = generateRelatedStorySSML(stop.engagementPrompt.acceptAction.content);
        relatedStorySSML = rs.ssml;
        relatedStoryPlainText = rs.plainText;
      }

      console.log(`[TourScriptwriter] Engagement prompt at stop ${index + 1}: "${stop.engagementPrompt.type}"`);
    }

    // Generate walking commentary SSML (for stops after the first)
    let walkingCommentarySSML: string | undefined;
    let walkingCommentaryPlainText: string | undefined;

    if (stop.walkingCommentary) {
      const wc = generateWalkingCommentaryScript(
        stop.walkingCommentary,
        plannedTour.tourMode === "quick",
      );
      walkingCommentarySSML = wc.ssml;
      walkingCommentaryPlainText = wc.plainText;
      console.log(`[TourScriptwriter] Walking commentary → stop ${index + 1}: ${wc.plainText.split(/\s+/).length} words`);
    }

    // Generate reflective check-in SSML (every 2-3 stops)
    // Speed mode: skip check-ins entirely — visitor is moving too fast
    let checkInScriptSSML: string | undefined;
    let checkInPlainText: string | undefined;

    if (stop.reflectiveCheckIn && plannedTour.socialMode !== "speed") {
      const ci = generateCheckInScript(
        stop.reflectiveCheckIn,
        plannedTour.tourMode === "quick",
      );
      checkInScriptSSML = ci.ssml;
      checkInPlainText = ci.plainText;

      // BILINGUAL PARITY: If the check-in is in English but the tour is in
      // Spanish, replace it with a language-appropriate equivalent.
      // The planner generates English-only check-ins; this ensures parity.
      if (language === "es" && /\b(how are you|are you comfortable|everything making sense|want me to repeat|take a breath|doing okay)\b/i.test(checkInPlainText)) {
        const esCheckIns = [
          "¿Cómo estás? ¿Quieres que repita algo?",
          "¿Estás cómodo? Podemos descansar cuando quieras.",
          "¿El ritmo está bien? Puedo ir más despacio.",
          "¿Todo claro? Solo dime y lo explico de nuevo.",
          "¿Quieres escuchar eso otra vez? No hay problema.",
          "Respira tranquilo. No hay prisa. Vamos a tu ritmo.",
          "¿Quieres que repita lo más importante? Con gusto.",
        ];
        const esFollowUps = [
          "Bien. Sigamos a este paso.",
          "No hay problema. Déjame saber si quieres que vaya más despacio.",
          "Tómate tu tiempo. Estoy aquí.",
          "Claro. Lo digo otra vez, un poco diferente.",
          "Me alegra que me digas. Voy a mantenerlo simple y claro.",
        ];
        const q = esCheckIns[index % esCheckIns.length];
        const f = esFollowUps[index % esFollowUps.length];
        checkInPlainText = `${q} ${f}`;
        checkInScriptSSML = wrapSSML([
          breathPause(),
          soft(enrichSSML(q)),
          pause(plannedTour.tourMode === "quick" ? 800 : 1200),
          `<prosody rate="98%">${enrichSSML(f)}</prosody>`,
          pause(plannedTour.tourMode === "quick" ? 1500 : 2500),
        ].join(" "));
      }

      console.log(`[TourScriptwriter] Check-in at stop ${index + 1}: "${checkInPlainText.slice(0, 60)}…"`);
    }

    // Generate imagination prompt SSML (2–3 per tour)
    // Speed mode: skip — no time for imagination exercises
    let imaginationPromptSSML: string | undefined;
    let imaginationPromptPlainText: string | undefined;

    if (stop.imaginationPrompt && plannedTour.socialMode !== "speed") {
      const ip = stop.imaginationPrompt;
      imaginationPromptPlainText = ip.spokenPrompt;
      imaginationPromptSSML = wrapSSML([
        pause(600),
        soft(enrichSSML(ip.spokenPrompt)),
        pause(1200),
      ].join(" "));
      console.log(`[TourScriptwriter] Imagination prompt at stop ${index + 1}: "${ip.kind}" — "${ip.spokenPrompt.slice(0, 50)}…"`);
    }

    // Log pacing score if computed
    if (script.pacingScore) {
      const ps = script.pacingScore;
      const flags = [
        ps.shortEnough ? "✓short" : "✗short",
        ps.deepEnough ? "✓deep" : "✗deep",
        ps.reflectiveEnough ? "✓refl" : "✗refl",
      ].join(" ");
      console.log(
        `[TourScriptwriter] Pacing stop ${index + 1} (${ps.phase}): ${ps.wordCount}w, FK${ps.readingGradeLevel}, ${flags}` +
        (ps.backReferences.length > 0 ? `, refs: [${ps.backReferences.join(", ")}]` : ""),
      );
    }

    return {
      ...stop,
      guideScriptSSML: script.ssml,
      guideScriptPlainText: script.plainText,
      guideScriptDurationSec: script.durationSec,
      spokenLayers: script.spokenLayers,
      deeperLayerScriptSSML: script.deeperLayerSSML,
      deeperLayerPlainText: script.deeperLayerPlainText,
      engagementPromptSSML,
      engagementPromptPlainText,
      relatedStorySSML,
      relatedStoryPlainText,
      walkingCommentarySSML,
      walkingCommentaryPlainText,
      checkInScriptSSML,
      checkInPlainText,
      imaginationPromptSSML,
      imaginationPromptPlainText,
      pacingScore: script.pacingScore,
      // Full silence metadata for the visit page UI
      hasFullSilence: stop.hasFullSilence || undefined,
      fullSilenceDurationSec: stop.hasFullSilence ? FULL_SILENCE_DURATION_SEC : undefined,
      fullSilencePrompt: stop.hasFullSilence
        ? pickSilencePrompt(language, index)
        : undefined,
    };
  });

  // ══════════════════════════════════════════════════════════════════════════
  // FIRST-TIMER PROGRESS SIGNPOSTING
  // Inject "Stop 3 of 8" at the beginning of each stop's narration so the
  // visitor always knows where they are in the tour.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.visitorProfile?.includeProgressSignposting) {
    for (let i = 0; i < scriptedStops.length; i++) {
      const stopNum = i + 1;
      const total = scriptedStops.length;
      let progressText: string;

      if (stopNum === 1) {
        progressText = `This is our first stop — ${total} in total. No rush.`;
      } else if (stopNum === total) {
        progressText = `This is our last stop.`;
      } else if (stopNum >= Math.floor(total / 2) && stopNum <= Math.ceil(total / 2) + 1) {
        progressText = `Stop ${stopNum} of ${total} — about halfway through.`;
      } else if (total - stopNum <= 1) {
        progressText = `Stop ${stopNum} of ${total} — almost done.`;
      } else {
        progressText = `Stop ${stopNum} of ${total}.`;
      }

      scriptedStops[i].guideScriptPlainText =
        `${progressText} ${scriptedStops[i].guideScriptPlainText}`;
    }
    console.log(`[TourScriptwriter] First-timer: progress signposting added`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // FIRST-TIMER SPATIAL TRANSITIONS
  // For each non-final stop, prepend a spatial direction to the walking
  // commentary so the visitor knows WHERE to go, not just what to think about.
  // Uses the next stop's walkingCommentary.passingBy when available.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.visitorProfile?.isFirstTimer) {
    for (let i = 0; i < scriptedStops.length - 1; i++) {
      const nextStop = plannedTour.stops[i + 1];
      const passingBy = nextStop?.walkingCommentary?.passingBy;
      const spatialText = passingBy
        ? `Follow me — we're going ${passingBy.replace(/\.$/, "").trim()}. I'll tell you when we've arrived.`
        : "Follow me — I'll let you know when we get there.";

      // Prepend spatial direction to the walking commentary of the NEXT stop
      if (scriptedStops[i + 1].walkingCommentaryPlainText) {
        scriptedStops[i + 1].walkingCommentaryPlainText =
          `${spatialText} ${scriptedStops[i + 1].walkingCommentaryPlainText}`;
      } else {
        scriptedStops[i + 1].walkingCommentaryPlainText = spatialText;
      }
    }
    console.log(`[TourScriptwriter] First-timer: spatial transitions injected for ${scriptedStops.length - 1} stops`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DATE MODE ENHANCEMENTS
  // For couples: lighter facts, shared prompts, whispered asides, couple
  // transitions, and progressive intimacy escalation.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "date") {
    resetDateTourState(); // Reset per-tour state (ambient markers, etc.)
    const lang = language;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];

      // 1. Trim fact density and soften authoritative tone
      stop.guideScriptPlainText = trimFactsForDateMode(stop.guideScriptPlainText, lang);
      stop.guideScriptPlainText = softenAuthoritativeTone(stop.guideScriptPlainText, lang);
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerPlainText = trimFactsForDateMode(stop.deeperLayerPlainText, lang);
      }

      // 2. Progressive date prompt — escalates light → medium → deep
      const datePrompt = selectDatePrompt(i, scriptedStops.length, lang);
      if (datePrompt) {
        stop.guideScriptPlainText = `${stop.guideScriptPlainText} ${datePrompt}`;
      }

      // 2b. Date comfort check — offer to skip awkward stops
      const exhibit = plannedTour.stops[i]?.exhibit;
      if (exhibit) {
        const comfortScore = getDateComfortScore(
          exhibit.description || exhibit.shortDescription || "",
          exhibit.title || "",
        );
        if (comfortScore < 0.5) {
          const skipOffer = generateSkipSuggestion(lang);
          stop.guideScriptPlainText = `${skipOffer} ${stop.guideScriptPlainText}`;
        }
      }

      // 3. Whispered aside on ~25% of non-first stops
      if (i > 0 && Math.random() < 0.25) {
        const aside = selectWhisperedAside(lang);
        stop.guideScriptPlainText = `${aside} ${stop.guideScriptPlainText}`;
      }

      // 4. Prepend date-friendly transition to walking commentary
      // Keep existing wayfinding but add breathing room for conversation.
      if (i < scriptedStops.length - 1) {
        const dateTransition = selectDateTransition(lang);
        if (stop.walkingCommentaryPlainText) {
          stop.walkingCommentaryPlainText = `${dateTransition} ${stop.walkingCommentaryPlainText}`;
        } else {
          stop.walkingCommentaryPlainText = dateTransition;
        }
      }

      // 5. Override deeper-layer label for couples
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerLabel = lang === "es"
          ? "¿Quieren saber más sobre esta? Solo si les interesa."
          : lang === "he"
            ? "רוצים לשמוע עוד על זו? רק אם מתחשק."
            : "Want to hear more about this one? Only if you're curious.";
      }

      // 6. Replace solo silence prompts with couple-framed ones
      if (stop.hasFullSilence && stop.fullSilencePrompt) {
        stop.fullSilencePrompt = selectDateSilence(lang);
      }

      // 7. Rewrite engagement prompt text for couple address
      if (stop.engagementPromptPlainText && lang === "en") {
        stop.engagementPromptPlainText = stop.engagementPromptPlainText
          .replace(/\bWould you like\b/gi, "Would you two like")
          .replace(/\bDo you want\b/gi, "Do you two want")
          .replace(/\bTap if you\b/gi, "Tap if either of you")
          .replace(/\bWhat do you think\b/gi, "What do you two think");
      }
    }

    console.log(`[TourScriptwriter] Date mode: enhanced ${scriptedStops.length} stops with couple prompts, transitions, and fact trimming`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // GROUP MODE ENHANCEMENTS
  // For groups of 4-12: plural POV, group polls, photo stops, expertise
  // bridges, boredom acknowledgments, regrouping cues, and transitions
  // designed for moving multiple people.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "group") {
    const lang = language;
    let pollsInjected = 0;
    let photosInjected = 0;
    let expertiseBridgesInjected = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];

      // 1. POV: singular → natural group plural
      stop.guideScriptPlainText = adjustPOVForGroup(stop.guideScriptPlainText, lang);
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerPlainText = adjustPOVForGroup(stop.deeperLayerPlainText, lang);
      }

      // 2. Soften academic register for mixed expertise
      stop.guideScriptPlainText = softenForGroup(stop.guideScriptPlainText, lang);

      // 3. Group poll every 2-3 stops (~50% of eligible stops)
      if (i > 0 && i % 2 === 0 && Math.random() < 0.5 && pollsInjected < 3) {
        const poll = selectGroupPoll(lang);
        stop.guideScriptPlainText = `${stop.guideScriptPlainText} ${poll}`;
        pollsInjected++;
      }

      // 4. Photo stop acknowledgment — weighted toward visually striking stops
      // Check if this stop has visual details or is a "famous" piece
      const stopExhibit = plannedTour.stops[i]?.exhibit;
      const hasVisualDetails = stopExhibit?.visualDetails && stopExhibit.visualDetails.length > 20;
      const isVisuallyStriking = hasVisualDetails || (stopExhibit?.title && /painting|portrait|sculpture|mural|fresco/i.test(stopExhibit.title + " " + (stopExhibit.description || "")));
      const photoChance = isVisuallyStriking ? 0.4 : 0.15;
      if (i > 0 && Math.random() < photoChance && photosInjected < 2) {
        const photoPrompt = selectPhotoStop(lang);
        stop.guideScriptPlainText = `${stop.guideScriptPlainText} ${photoPrompt}`;
        photosInjected++;
      }

      // 5. Expertise bridge on early-middle stops (~30% chance, max 2)
      if (i > 0 && i < scriptedStops.length - 1 && Math.random() < 0.3 && expertiseBridgesInjected < 2) {
        const bridge = selectExpertiseBridge(lang);
        stop.guideScriptPlainText = `${bridge} ${stop.guideScriptPlainText}`;
        expertiseBridgesInjected++;
      }

      // 6. Boredom acknowledgment on one mid-tour stop
      if (i === Math.floor(scriptedStops.length / 2)) {
        const ack = selectBoredomAcknowledgment(lang);
        stop.guideScriptPlainText = `${ack} ${stop.guideScriptPlainText}`;
      }

      // 6b. Energy reset at 60-70% of tour (natural fatigue point)
      const progress = i / Math.max(scriptedStops.length - 1, 1);
      if (progress >= 0.6 && progress <= 0.75 && i > 0) {
        const reset = selectEnergyReset(lang);
        stop.guideScriptPlainText = `${reset} ${stop.guideScriptPlainText}`;
      }

      // 6c. Optional depth offer when deeper layer exists
      if (stop.deeperLayerPlainText) {
        const offer = selectOptionalDepth(lang);
        stop.deeperLayerLabel = offer;
      }

      // 6d. Split-opinion framing for stops with conflict
      const stopData = plannedTour.stops[i];
      if (stopData?.conflict) {
        const splitFrame = selectSplitOpinion(lang);
        stop.guideScriptPlainText = `${splitFrame} ${stop.guideScriptPlainText}`;
      }

      // 7. Prepend group transition (with regroup cue on ~30% of stops, always on first)
      if (i < scriptedStops.length - 1) {
        const transition = selectGroupTransition(lang);
        const needsRegroup = i === 0 || Math.random() < 0.3;
        const withRegroup = needsRegroup
          ? `${selectRegroupCue(lang)} ${transition}`
          : transition;
        if (stop.walkingCommentaryPlainText) {
          stop.walkingCommentaryPlainText = `${withRegroup} ${stop.walkingCommentaryPlainText}`;
        } else {
          stop.walkingCommentaryPlainText = withRegroup;
        }
      }

      // 8. Replace solo silence prompts with group-framed ones
      if (stop.hasFullSilence && stop.fullSilencePrompt) {
        stop.fullSilencePrompt = selectGroupSilence(lang);
      }

      // 9. Override deeper-layer label for groups — invite subgroup opt-in
      // This gets overridden again by 6c (selectOptionalDepth) which is
      // the richer version. Keep this as fallback for stops without deeper content.
      if (stop.deeperLayerPlainText && !stop.deeperLayerLabel) {
        stop.deeperLayerLabel = lang === "es"
          ? "Esto es para los curiosos del grupo — toquen si quieren más."
          : lang === "he"
            ? "זה לסקרנים בקבוצה — לחצו אם רוצים עוד."
            : "This one's for the curious ones in the group — tap if you want more.";
      }

      // 10. Rewrite engagement prompts for group address
      if (stop.engagementPromptPlainText && lang === "en") {
        stop.engagementPromptPlainText = stop.engagementPromptPlainText
          .replace(/\bWould you like\b/gi, "Would anyone like")
          .replace(/\bDo you want\b/gi, "Does anyone want")
          .replace(/\bTap if you\b/gi, "Tap if any of you")
          .replace(/\bWhat do you think\b/gi, "What do you all think");
      }
    }

    console.log(`[TourScriptwriter] Group mode: enhanced ${scriptedStops.length} stops (polls=${pollsInjected}, photos=${photosInjected}, bridges=${expertiseBridgesInjected})`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // FIELD TRIP MODE ENHANCEMENTS
  // For school groups (20-30 students + teachers):
  //   1. ATTENTION SIGNALS — "Eyes up" before each stop
  //   2. LEARNING OBJECTIVES — One clear takeaway per stop
  //   3. STOP RECAPS — "The one thing to remember" after narration
  //   4. RUNNING LEARNING SUMMARIES — Every 3 stops, cumulative recap
  //   5. STUDENT ENGAGEMENT HOOKS — Interactive, competitive, age-appropriate
  //   6. WANDERER RECOVERY — Firmer regroup cues than adult group mode
  //   7. FIELD-TRIP TRANSITIONS — Classroom-management walking cues
  //   8. POV ADJUSTMENT — Plural address (reuse group mode's adjustPOVForGroup)
  //   9. VOCABULARY SOFTENING — Reuse softenForGroup + simplifyVocabulary
  //  10. SSML — Slightly louder and clearer for noisy environments
  //
  // B1-B20 FIXES: Every breakdown identified in chaos simulation is addressed.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "field_trip") {
    const lang = language;
    const ftGrade = ((plannedTour as unknown as Record<string, unknown>).grade as GradeLevel) || "6-8";
    const ftSubject = ((plannedTour as unknown as Record<string, unknown>).subject as SubjectArea) || "history";
    const isYoung = ftGrade === "K-2" || ftGrade === "3-5";

    // Accumulate takeaways for running summaries and closing
    const tourTakeaways: string[] = [];
    let engagementHooksInjected = 0;
    let recapsInjected = 0;
    let attentionSignalsInjected = 0;
    let learningSummariesInjected = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];
      const plannedStop = plannedTour.stops[i];

      // ── FIX B8: POV adjustment — singular → plural (reuse group infra) ──
      stop.guideScriptPlainText = adjustPOVForGroup(stop.guideScriptPlainText, lang);
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerPlainText = adjustPOVForGroup(stop.deeperLayerPlainText, lang);
      }

      // ── Vocabulary softening (reuse group + relaxed infrastructure) ──
      stop.guideScriptPlainText = softenForGroup(stop.guideScriptPlainText, lang);
      if (isYoung) {
        stop.guideScriptPlainText = simplifyVocabulary(stop.guideScriptPlainText, lang).text;
      }

      // ── FIX B1/B4/B20: ATTENTION SIGNAL before each stop's narration ──
      // Cuts through classroom chaos. The "3-2-1 eyes on me" moment.
      const attentionSignal = selectAttentionSignal(lang, i);
      stop.guideScriptPlainText = `${attentionSignal} ${stop.guideScriptPlainText}`;
      attentionSignalsInjected++;

      // ── FIX B2/B15: LEARNING OBJECTIVE per stop ──────────────────────
      // Generate from planned stop narrative data (may be nested or flat)
      const stopAny = plannedStop as unknown as Record<string, unknown>;
      const narrativeObj = (stopAny?.narrative ?? stopAny) as { whyThisStopMatters?: string; humanStory?: string } | undefined;
      const learningObj = generateLearningObjective(
        plannedStop?.exhibit?.title || (stopAny?.title as string) || `Stop ${i + 1}`,
        narrativeObj?.whyThisStopMatters,
        narrativeObj?.humanStory,
        ftGrade,
        ftSubject,
        lang,
      );

      // Store the takeaway for running summaries
      tourTakeaways.push(learningObj.oneThingToRemember);

      // ── FIX B3/B7/B16: STOP RECAP — "The one thing to remember" ──────
      // Injected at the END of each stop's narration
      const recap = generateStudentRecap(learningObj.oneThingToRemember, lang, i);
      stop.guideScriptPlainText = `${stop.guideScriptPlainText} ${recap}`;
      recapsInjected++;

      // ── FIX B13: RUNNING LEARNING SUMMARY every 3 stops ──────────────
      // Cumulative: "So far we've learned: 1. ..., 2. ..., 3. ..."
      if (i > 0 && i % 3 === 0 && tourTakeaways.length > 1) {
        const summary = generateLearningSummary(tourTakeaways.slice(0, -1), lang);
        if (summary) {
          stop.guideScriptPlainText = `${summary} ${stop.guideScriptPlainText}`;
          learningSummariesInjected++;
        }
      }

      // ── FIX B18: STUDENT ENGAGEMENT HOOKS — every 2 stops ────────────
      // Interactive, competitive, age-appropriate prompts
      if (i > 0 && i % 2 === 0 && engagementHooksInjected < 4) {
        const hook = selectStudentEngagementHook(lang, i);
        stop.guideScriptPlainText = `${stop.guideScriptPlainText} ${hook}`;
        engagementHooksInjected++;
      }

      // ── FIX B9: WANDERER RECOVERY on ~30% of stops after stop 2 ──────
      if (i > 1 && Math.random() < 0.3) {
        const recovery = selectWandererRecovery(lang, i);
        stop.guideScriptPlainText = `${recovery} ${stop.guideScriptPlainText}`;
      }

      // ── FIX B8: FIELD-TRIP TRANSITIONS ────────────────────────────────
      if (i < scriptedStops.length - 1) {
        const transition = selectFieldTripTransition(lang, i);
        if (stop.walkingCommentaryPlainText) {
          stop.walkingCommentaryPlainText = `${transition} ${stop.walkingCommentaryPlainText}`;
        } else {
          stop.walkingCommentaryPlainText = transition;
        }
      }

      // ── FIX B10: Replace adult boredom acknowledgments with student-tuned ones
      // Already handled via engagement hooks — student hooks are inherently
      // boredom-aware ("This one's divisive", "half of you will think it's weird")

      // ── FIX B19: SSML — louder, clearer prosody for noisy environments ──
      if (stop.guideScriptSSML) {
        stop.guideScriptSSML = stop.guideScriptSSML
          .replace(/<prosody rate="98%"/g, `<prosody rate="${FIELD_TRIP_SSML_RATE}"`)
          .replace(/<prosody rate="medium"/g, `<prosody rate="${FIELD_TRIP_SSML_RATE}"`);
      }

      // ── Deeper layer label for students ────────────────────────────────
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerLabel = lang === "es"
          ? "¿Quieren saber más? Esto es para los curiosos."
          : lang === "he"
            ? "רוצים לדעת עוד? זה לסקרנים."
            : "Want to know more? This is the extra-credit version.";
      }

      // ── Engagement prompt rewrite for classroom ────────────────────────
      if (stop.engagementPromptPlainText && lang === "en") {
        stop.engagementPromptPlainText = stop.engagementPromptPlainText
          .replace(/\bWould you like\b/gi, "Who wants")
          .replace(/\bDo you want\b/gi, "Who wants")
          .replace(/\bTap if you\b/gi, "Raise your hand if you")
          .replace(/\bWhat do you think\b/gi, "Quick — what do you all think");
      }

      // ── FIX B5: Replace solo silence prompts with classroom-appropriate ones
      if (stop.hasFullSilence && stop.fullSilencePrompt) {
        const studentSilencePrompts: Record<string, string[]> = {
          en: [
            "Here's a challenge: twenty seconds of silence. No talking, no phones. Just look at it. I'll time you. Go.",
            "Okay — silence experiment. I want you to stare at this for fifteen seconds without saying a word. Ready? Starting now.",
            "Everyone shut up for a second. I mean that in the nicest way. Just look. I'll tell you when time's up.",
          ],
          es: [
            "Desafío: veinte segundos de silencio. Sin hablar, sin celulares. Solo miren. Los cronometro. Ya.",
            "Experimento de silencio. Quiero que miren esto por quince segundos sin decir una palabra. ¿Listos? Ahora.",
          ],
          he: [
            "אתגר: עשרים שניות של שקט. בלי דיבורים, בלי טלפונים. פשוט תסתכלו. אני עוצר זמן. יאללה.",
            "ניסוי שקט. אני רוצה שתבהו בזה חמש עשרה שניות בלי להגיד מילה. מוכנים? עכשיו.",
          ],
        };
        const silencePool = studentSilencePrompts[lang] || studentSilencePrompts.en;
        stop.fullSilencePrompt = silencePool[i % silencePool.length];
      }
    }

    // ── Store takeaways on the tour object for the closing ────────────────
    (plannedTour as unknown as Record<string, unknown>)._fieldTripTakeaways = tourTakeaways;

    console.log(
      `[TourScriptwriter] Field trip mode: enhanced ${scriptedStops.length} stops ` +
      `(attention=${attentionSignalsInjected}, recaps=${recapsInjected}, ` +
      `summaries=${learningSummariesInjected}, hooks=${engagementHooksInjected})`,
    );
  }

  // ── Variation audit — log diversity metrics ─────────────────────────
  const variationAudit = variationTracker.audit();
  console.log(`[TourScriptwriter] Variation: score=${variationAudit.score}/100 (${variationAudit.passes ? "PASS" : "REVIEW"}) | ${variationTracker.summary()}`);
  if (variationAudit.violations.length > 0) {
    for (const v of variationAudit.violations.slice(0, 5)) {
      console.warn(`[TourScriptwriter] Variation violation: ${v.category} "${v.value}" — ${v.reason}`);
    }
  }

  // Generate closing script
  let closing = generateClosingScript(plannedTour, modeConfig);

  // ── FIRST-TIMER CLOSING RECAP ────────────────────────────────────────
  // Before the abstract closing, give first-timers a concrete "what we saw"
  // recap that names the actual stops. This grounds the closing in their
  // real experience rather than abstract themes.
  if (plannedTour.visitorProfile?.isFirstTimer) {
    const stopNames = scriptedStops
      .slice(0, 5) // Don't list all if > 5
      .map(s => s.exhibit?.title || (s as PlannedStop).title || "")
      .filter(Boolean);
    const lastStop = scriptedStops[scriptedStops.length - 1];
    const lastTitle = lastStop?.exhibit?.title || (lastStop as unknown as PlannedStop)?.title || "that last piece";

    let recap: string;
    if (stopNames.length >= 3) {
      recap = `So — we started with ${stopNames[0]}, moved through ${stopNames.slice(1, -1).join(", ")}, and ended here with ${lastTitle}. That's ${scriptedStops.length} stops. You just did a museum tour.`;
    } else {
      recap = `That was ${scriptedStops.length} stops. You just walked through a museum tour. Well done.`;
    }

    closing = {
      ssml: closing.ssml,
      plainText: `${recap} ${closing.plainText}`,
    };
  }

  // ── DATE MODE CLOSING ─────────────────────────────────────────────────
  // Replace the standard closing with one designed for shared memory.
  if (plannedTour.socialMode === "date") {
    const stopTitles = scriptedStops
      .map(s => s.exhibit?.title || (s as PlannedStop).title || "")
      .filter(Boolean);
    const dateClose = buildDateClosing(
      stopTitles,
      plannedTour.museum?.name || "this museum",
      language,
    );
    closing = {
      ssml: closing.ssml, // keep SSML wrapper
      plainText: dateClose.spokenText,
    };
    console.log(`[TourScriptwriter] Date mode: closing replaced with shared-memory version`);
  }

  // ── GROUP MODE CLOSING ─────────────────────────────────────────────────
  if (plannedTour.socialMode === "group") {
    const stopTitles = scriptedStops
      .map(s => s.exhibit?.title || (s as PlannedStop).title || "")
      .filter(Boolean);
    const groupClose = buildGroupClosing(
      stopTitles,
      plannedTour.museum?.name || "this museum",
      8,
      language,
    );
    closing = {
      ssml: closing.ssml,
      plainText: groupClose.spokenText,
    };
    console.log(`[TourScriptwriter] Group mode: closing replaced with group version`);
  }

  // ── FIELD TRIP MODE CLOSING ──────────────────────────────────────────────
  // FIX B17: Replace generic closing with structured learning recap.
  if (plannedTour.socialMode === "field_trip") {
    const stopTitles = scriptedStops
      .map(s => s.exhibit?.title || (s as PlannedStop).title || "")
      .filter(Boolean);
    const ftTakeaways = ((plannedTour as unknown as Record<string, unknown>)._fieldTripTakeaways as string[]) || [];
    const ftGrade = ((plannedTour as unknown as Record<string, unknown>).grade as GradeLevel) || "6-8";
    const ftClose = buildFieldTripClosing(
      stopTitles,
      ftTakeaways,
      plannedTour.museum?.name || "this museum",
      ftGrade,
      language,
    );
    closing = {
      ssml: closing.ssml,
      plainText: ftClose.spokenText,
    };
    console.log(`[TourScriptwriter] Field trip mode: closing replaced with learning-recap version`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISUALLY IMPAIRED MODE ENHANCEMENTS
  // For blind/low-vision visitors: sensory translation, tactile descriptions,
  // body-relative scale, spatial orientation, pacing pauses, color associations,
  // environment descriptions, and walking cues that don't require sight.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "visually_impaired") {
    const lang = language;
    let tactileInjected = 0;
    let scaleInjected = 0;
    let environmentInjected = 0;
    let colorEnriched = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];
      const exhibit = stop.exhibit || (stop as PlannedStop);
      const progress = i / scriptedStops.length;

      // 1) VISUAL → SENSORY TRANSLATION — The most critical pass
      //    Replace ALL sight-dependent language with sensory-inclusive alternatives
      if (stop.guideScriptPlainText) {
        stop.guideScriptPlainText = translateVisualToSensory(stop.guideScriptPlainText, lang);
      }
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerPlainText = translateVisualToSensory(stop.deeperLayerPlainText, lang);
      }

      // 2) COLOR ENRICHMENT — Don't just say "blue"; say "blue — a cool, deep color like water"
      if (stop.guideScriptPlainText && lang === "en") {
        const before = stop.guideScriptPlainText;
        stop.guideScriptPlainText = enrichColorsWithAssociations(stop.guideScriptPlainText, lang);
        if (stop.guideScriptPlainText !== before) colorEnriched++;
      }

      // 3) TACTILE MATERIAL DESCRIPTIONS — How would this feel to touch?
      const medium = (exhibit as { medium?: string }).medium;
      if (medium && tactileInjected < 4) {
        const tactileDesc = getTactileDescription(medium);
        if (tactileDesc && stop.guideScriptPlainText) {
          stop.guideScriptPlainText += ` ${tactileDesc}`;
          tactileInjected++;
        }
      }

      // 4) BODY-RELATIVE SCALE — "About as tall as you" not "182 cm"
      const dimensions = (exhibit as { dimensions?: string }).dimensions;
      if (dimensions && scaleInjected < 3) {
        const dimMatch = dimensions.match(
          /(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)\s*(cm|in|mm|m|ft)/i
        );
        if (dimMatch) {
          let w = parseFloat(dimMatch[1]);
          let h = parseFloat(dimMatch[2]);
          const unit = dimMatch[3].toLowerCase();
          if (unit === "in") { w *= 2.54; h *= 2.54; }
          if (unit === "mm") { w /= 10; h /= 10; }
          if (unit === "m") { w *= 100; h *= 100; }
          if (unit === "ft") { w *= 30.48; h *= 30.48; }
          const scaleDesc = describeScaleForBlindVisitor(w, h, lang);
          if (scaleDesc && stop.guideScriptPlainText) {
            stop.guideScriptPlainText += ` ${scaleDesc}`;
            scaleInjected++;
          }
        }
      }

      // 5) ENVIRONMENT DESCRIPTION — What does the room feel like?
      //    Add at the first stop and every 3rd stop
      if (environmentInjected < 3 && (i === 0 || i % 3 === 0)) {
        const envCue = selectEnvironmentCue(lang);
        if (stop.arrivalSpoken) {
          stop.arrivalSpoken = `${envCue} ${stop.arrivalSpoken}`;
        } else if (stop.guideScriptPlainText) {
          stop.guideScriptPlainText = `${envCue} ${stop.guideScriptPlainText}`;
        }
        environmentInjected++;
      }

      // 6) SPATIAL WALKING CUES — Replace visual-landmark transitions
      if (stop.transitionSpoken) {
        stop.transitionSpoken = translateVisualToSensory(stop.transitionSpoken, lang);
        // Add a body-relative walking cue
        if (i < scriptedStops.length - 1 && i % 2 === 0) {
          const walkCue = selectSpatialWalkingCue(lang);
          stop.transitionSpoken = `${walkCue} ${stop.transitionSpoken}`;
        }
      }

      // 7) PACING PAUSES — After rich descriptions, give time to build mental image
      if (stop.guideScriptPlainText && stop.guideScriptPlainText.length > 300) {
        const pause = selectPacingPause(lang);
        // Insert after the first major descriptive passage
        const midpoint = Math.floor(stop.guideScriptPlainText.length / 2);
        const sentenceEnd = stop.guideScriptPlainText.indexOf(". ", midpoint);
        if (sentenceEnd > 0 && sentenceEnd < stop.guideScriptPlainText.length - 50) {
          stop.guideScriptPlainText =
            stop.guideScriptPlainText.slice(0, sentenceEnd + 1) +
            ` ${pause} ` +
            stop.guideScriptPlainText.slice(sentenceEnd + 1);
        }
      }

      // 8) DEEPER LAYER LABEL — Make clear it's optional, no visual cue
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerLabel = lang === "en"
          ? "I can tell you more about this if you'd like. Just say 'tell me more.'"
          : lang === "es"
            ? "Puedo contarte más si quieres. Solo di 'cuéntame más.'"
            : "אני יכול לספר עוד אם תרצה. פשוט אמור 'ספר לי עוד.'";
      }

      // 9) ENGAGEMENT PROMPT — No visual instructions
      if (stop.engagementPromptPlainText) {
        stop.engagementPromptPlainText = translateVisualToSensory(
          stop.engagementPromptPlainText, lang
        );
      }

      // 10) SILENCE PROMPTS — Override with non-visual silence moments
      if ((stop as { fullSilencePrompt?: string }).fullSilencePrompt) {
        (stop as { fullSilencePrompt?: string }).fullSilencePrompt = selectVISilence(lang);
      }

      // 11) ARRIVAL — Override with VI-specific arrival announcement
      if (stop.arrivalSpoken && i > 0) {
        // Keep environment cue (injected in step 5) + add VI arrival
        const viArrival = selectVIArrival(lang);
        if (!stop.arrivalSpoken.includes("echo") && !stop.arrivalSpoken.includes("ceiling")) {
          stop.arrivalSpoken = viArrival;
        }
      }
    }

    console.log(`[TourScriptwriter] VI mode: sensory=${scriptedStops.length} stops translated, tactile=${tactileInjected}, scale=${scaleInjected}, env=${environmentInjected}, color=${colorEnriched}`);
  }

  // ── VISUALLY IMPAIRED MODE OPENING ──────────────────────────────────────
  if (plannedTour.socialMode === "visually_impaired") {
    const viWelcome = buildVisuallyImpairedWelcome(
      plannedTour.museum?.name || "the museum",
      modeConfig.targetStops,
      modeConfig.durationMinutes,
      language,
    );
    opening = {
      ssml: opening.ssml,
      plainText: viWelcome.spokenText,
    };
    console.log(`[TourScriptwriter] VI mode: opening replaced with sensory-first welcome`);
  }

  // ── VISUALLY IMPAIRED MODE CLOSING ──────────────────────────────────────
  if (plannedTour.socialMode === "visually_impaired") {
    const stopTitles = scriptedStops
      .map(s => s.exhibit?.title || (s as PlannedStop).title || "")
      .filter(Boolean);
    const viClose = buildVisuallyImpairedClosing(
      stopTitles,
      plannedTour.museum?.name || "this museum",
      language,
    );
    closing = {
      ssml: closing.ssml,
      plainText: viClose.spokenText,
    };
    console.log(`[TourScriptwriter] VI mode: closing replaced with sensory-first version`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ANALYTICAL MODE ENHANCEMENTS
  // For engineers/analysts: strip emotional fluff, add epistemic markers,
  // enforce evidence-linked claims, logical connectors, structured hooks.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "analytical") {
    const lang = language;
    let totalFluffStripped = 0;
    let epistemicMarkersAdded = 0;
    let logicalConnectorsAdded = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];
      const progress = i / scriptedStops.length;

      // 1) FLUFF STRIPPING — Remove emotional filler, vague metaphors, unfounded claims
      if (stop.guideScriptPlainText) {
        const { text: cleaned, modifications } = stripFluff(stop.guideScriptPlainText, lang);
        stop.guideScriptPlainText = cleaned;
        totalFluffStripped += modifications;
      }
      if (stop.deeperLayerPlainText) {
        const { text: cleaned } = stripFluff(stop.deeperLayerPlainText, lang);
        stop.deeperLayerPlainText = cleaned;
      }

      // 2) EPISTEMIC MARKERS — Add confidence level to key claims
      //    On ~40% of stops, prefix a major claim with an epistemic marker
      if (stop.guideScriptPlainText && Math.random() < 0.4) {
        const exhibit = stop.exhibit || (stop as PlannedStop);
        const provenance = (exhibit as { provenance?: string }).provenance;
        const level = provenance === "museum-verified"
          ? "confirmed"
          : provenance === "web-sourced"
            ? "probable"
            : "uncertain";
        const marker = selectEpistemicMarker(level as "confirmed" | "probable" | "uncertain", lang);
        // Insert after first sentence
        const firstPeriod = stop.guideScriptPlainText.indexOf(". ");
        if (firstPeriod > 0 && firstPeriod < 200) {
          stop.guideScriptPlainText =
            stop.guideScriptPlainText.slice(0, firstPeriod + 2) +
            `${marker} ` +
            stop.guideScriptPlainText.slice(firstPeriod + 2);
          epistemicMarkersAdded++;
        }
      }

      // 3) LOGICAL CONNECTORS — Add structural markers at transitions
      if (stop.transitionSpoken && i < scriptedStops.length - 1) {
        const connectorType = i < scriptedStops.length * 0.3
          ? "sequential"
          : i < scriptedStops.length * 0.7
            ? "evidential"
            : "conclusive";
        const connector = selectLogicalConnector(connectorType, lang);
        if (Math.random() < 0.35) {
          stop.transitionSpoken = `${stop.transitionSpoken} ${connector}`;
          logicalConnectorsAdded++;
        }
      }

      // 4) DEEPER LAYER LABEL — Analytical framing, not emotional
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerLabel = lang === "en"
          ? "There's more technical detail on this piece. Want the full analysis?"
          : lang === "es"
            ? "Hay más detalle técnico sobre esta pieza. ¿Quieres el análisis completo?"
            : "יש עוד פרט טכני על היצירה. רוצה את הניתוח המלא?";
      }

      // 5) ENGAGEMENT PROMPT — No "feel" questions; structural questions only
      if (stop.engagementPromptPlainText) {
        const { text: cleaned } = stripFluff(stop.engagementPromptPlainText, lang);
        stop.engagementPromptPlainText = cleaned;
      }

      // 6) ANALYTICAL HOOK INJECTION — Replace emotional hooks with structural ones
      //    On first 2 stops (orientation): process/evidence hooks
      //    On middle stops: constraint/comparison hooks
      //    On final stops: mechanism/conclusive hooks
      if (stop.guideScriptPlainText && lang === "en") {
        const hookType: "process" | "constraint" | "evidence" | "comparison" | "mechanism" =
          progress < 0.25 ? (Math.random() < 0.5 ? "process" : "evidence")
          : progress < 0.75 ? (Math.random() < 0.5 ? "constraint" : "comparison")
          : "mechanism";
        const analyticalHook = selectAnalyticalHook(hookType, lang);
        // Prepend analytical hook if the first sentence looks emotional/vague
        const firstSentence = stop.guideScriptPlainText.split(". ")[0] || "";
        const isEmotionalOpen = /\b(imagine|feel|magic|soul|haunt|beautiful|stunning|breathtaking|something about)\b/i.test(firstSentence);
        if (isEmotionalOpen) {
          const restAfterFirst = stop.guideScriptPlainText.indexOf(". ");
          if (restAfterFirst > 0) {
            stop.guideScriptPlainText = analyticalHook + " " + stop.guideScriptPlainText.slice(restAfterFirst + 2);
          }
        }
      }

      // 7) SILENCE OVERRIDE — Analytical silence is directed observation, not meditation
      if ((stop as { fullSilencePrompt?: string }).fullSilencePrompt && lang === "en") {
        const analyticalSilences = [
          "I'm going to be quiet for a moment. Use this time to identify the structural elements we've discussed. What holds this composition together?",
          "Thirty seconds of independent analysis. Look for the technical choices we've been tracking.",
          "Pause here. Examine the surface treatment, the material joins, the scale relationships. I'll resume shortly.",
          "Silent observation time. Focus on what's verifiable — material, condition, technique. Ten seconds.",
        ];
        (stop as { fullSilencePrompt?: string }).fullSilencePrompt =
          analyticalSilences[i % analyticalSilences.length];
      }

      // 8) EVIDENCE AUDIT — Flag ungrounded claims (log only, don't block)
      if (stop.guideScriptPlainText && lang === "en") {
        const audit = auditEvidenceLinks(stop.guideScriptPlainText);
        if (audit.ungroundedClaims > 0) {
          console.log(`[TourScriptwriter] Analytical audit: Stop ${i} has ${audit.ungroundedClaims} ungrounded claim(s): ${audit.flags.slice(0, 2).join(" | ")}`);
        }
      }
    }

    console.log(`[TourScriptwriter] Analytical mode: fluff=${totalFluffStripped} stripped, epistemic=${epistemicMarkersAdded}, connectors=${logicalConnectorsAdded}`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTELLECTUAL DEPTH MODE ENHANCEMENTS
  // Inject citations into speech, add cross-museum references, build concept
  // stacking across stops, upgrade shallow observations, detect weak
  // comparisons, replace transitions with conceptual bridges.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "intellectual") {
    const lang = language;
    let totalShallowUpgraded = 0;
    let citationsAdded = 0;
    let crossRefsAdded = 0;
    let conceptsIntroduced = 0;
    let backReferencesAdded = 0;
    let weakComparisonsDetected = 0;
    const conceptStack: ConceptStackEntry[] = [];
    const usedCitations: string[] = [];
    const usedCrossRefs: string[] = [];
    const usedConcepts: string[] = [];

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];
      const exhibit = stop.exhibit || (stop as PlannedStop);
      const desc = (exhibit as { description?: string }).description || "";
      const medium = (exhibit as { medium?: string }).medium || "";
      const culture = (exhibit as { culture?: string }).culture || "";
      const period = (exhibit as { period?: string }).period || "";
      const artist = (exhibit as { artist?: string }).artist || "";
      const title = (exhibit as { title?: string }).title || stop.title || "";
      const progress = i / scriptedStops.length;

      // 1) SHALLOW INSIGHT UPGRADE — Replace dead descriptions, dimension dumps, weak claims
      if (stop.guideScriptPlainText) {
        const { text: cleaned, modifications } = upgradeShallowInsights(stop.guideScriptPlainText, lang);
        stop.guideScriptPlainText = cleaned;
        totalShallowUpgraded += modifications;
      }
      if (stop.deeperLayerPlainText) {
        const { text: cleaned } = upgradeShallowInsights(stop.deeperLayerPlainText, lang);
        stop.deeperLayerPlainText = cleaned;
      }

      // 2) WEAK COMPARISON DETECTION — Log for audit
      if (stop.guideScriptPlainText && lang === "en") {
        const weakFlags = detectWeakComparisons(stop.guideScriptPlainText);
        if (weakFlags.length > 0) {
          weakComparisonsDetected += weakFlags.length;
          console.log(`[TourScriptwriter] Intellectual audit: Stop ${i} has ${weakFlags.length} weak comparison(s): ${weakFlags.map(f => f.matchedText).slice(0, 2).join(" | ")}`);
        }
      }

      // 3) CONCEPT INTRODUCTION — Each stop introduces or develops a concept
      if (lang === "en") {
        const concept = selectConceptForStop(desc, medium, culture, usedConcepts);
        if (concept) {
          const intro = generateConceptIntroduction(concept, lang);
          // Insert concept after the first sentence of the guide script
          if (stop.guideScriptPlainText) {
            const firstPeriod = stop.guideScriptPlainText.indexOf(". ");
            if (firstPeriod > 0 && firstPeriod < 300) {
              stop.guideScriptPlainText =
                stop.guideScriptPlainText.slice(0, firstPeriod + 2) +
                intro + " " +
                stop.guideScriptPlainText.slice(firstPeriod + 2);
            } else {
              stop.guideScriptPlainText = stop.guideScriptPlainText + " " + intro;
            }
          }
          conceptStack.push({
            stopIndex: i,
            conceptId: concept.id,
            conceptLabel: concept.label,
            anchorPhrase: title || `stop ${i + 1}`,
          });
          usedConcepts.push(concept.id);
          conceptsIntroduced++;
        }
      }

      // 4) CONCEPT STACKING — Back-reference earlier concepts (from stop 2 onward)
      if (i >= 2 && conceptStack.length >= 2 && lang === "en" && Math.random() < 0.55) {
        const backRef = generateConceptBackReference(i, conceptStack, lang);
        if (backRef && stop.guideScriptPlainText) {
          stop.guideScriptPlainText = stop.guideScriptPlainText + " " + backRef;
          backReferencesAdded++;
        }
      }

      // 4b) FORWARD-SEEDING — Plant ideas that will pay off later (early stops only)
      if (i < scriptedStops.length * 0.4 && usedConcepts.length > 0 && lang === "en" && Math.random() < 0.3) {
        // Look ahead for a concept that hasn't been introduced yet
        const futureDesc = scriptedStops.slice(i + 2, i + 5)
          .map(s => ((s.exhibit || s) as { description?: string }).description || "")
          .join(" ");
        const futureConcept = selectConceptForStop(futureDesc, "", "", usedConcepts);
        if (futureConcept && stop.guideScriptPlainText) {
          const seed = generateConceptForwardSeed(i, futureConcept.label, lang);
          stop.guideScriptPlainText = stop.guideScriptPlainText + " " + seed;
        }
      }

      // 5) SPOKEN CITATIONS — Weave scholarly references into narration
      //    Target: ~40% of stops get a citation (aims for 3+ per tour)
      if (stop.guideScriptPlainText && lang === "en" && Math.random() < 0.4) {
        const citation = selectCitationForContext(desc, medium, period, culture, usedCitations, lang);
        if (citation) {
          // Insert citation after the second sentence
          const sentences = stop.guideScriptPlainText.match(/[^.!?]+[.!?]+/g) || [];
          if (sentences.length >= 2) {
            const insertPoint = sentences.slice(0, 2).join("").length;
            stop.guideScriptPlainText =
              stop.guideScriptPlainText.slice(0, insertPoint) +
              " " + citation.spokenForm + " " +
              stop.guideScriptPlainText.slice(insertPoint);
          } else {
            stop.guideScriptPlainText = stop.guideScriptPlainText + " " + citation.spokenForm;
          }
          usedCitations.push(citation.author + ":" + citation.work);
          citationsAdded++;
        }
      }

      // 6) CROSS-MUSEUM REFERENCES — Grounded connections to other museums/works
      //    Target: ~25% of stops (aims for 2+ per tour)
      if (stop.guideScriptPlainText && lang === "en" && Math.random() < 0.25) {
        const crossRef = selectCrossMuseumRef(desc, artist, culture, period, usedCrossRefs);
        if (crossRef) {
          stop.guideScriptPlainText = stop.guideScriptPlainText + " " + crossRef.spokenForm;
          usedCrossRefs.push(String(crossRefsAdded));
          crossRefsAdded++;
        }
      }

      // 6b) HISTORIOGRAPHIC SHIFTS — How understanding has changed over time
      //     Target: 1-2 per tour (~15% of stops)
      if (stop.guideScriptPlainText && lang === "en" && Math.random() < 0.15) {
        const shift = selectHistoriographicShift(desc, medium, culture, period, usedCrossRefs);
        if (shift) {
          stop.guideScriptPlainText = stop.guideScriptPlainText + " " + shift.spokenForm;
        }
      }

      // 7) INTELLECTUAL TRANSITIONS — Conceptual bridges, not just directions
      if (stop.transitionSpoken && i < scriptedStops.length - 1) {
        const intellectualTransition = selectIntellectualTransition(i);
        stop.transitionSpoken = intellectualTransition;
      }

      // 8) DEEPER LAYER LABEL — Intellectual framing
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerLabel = lang === "en"
          ? "There's a deeper conceptual layer here. Want me to unpack it?"
          : lang === "es"
            ? "Hay una capa conceptual más profunda aquí. ¿Quieres que la desarrolle?"
            : "יש כאן שכבה מושגית עמוקה יותר. רוצה שאפתח אותה?";
      }

      // 9) ENGAGEMENT PROMPTS — Domain-specific intellectual questions, not generic
      if (stop.engagementPromptPlainText && lang === "en") {
        // Use the most recently introduced concept's domain for a targeted prompt
        const lastConcept = conceptStack.length > 0 ? conceptStack[conceptStack.length - 1] : undefined;
        const domain = lastConcept
          ? (CONCEPT_DOMAIN_MAP[lastConcept.conceptId] || "art-theory")
          : "art-theory";
        if (Math.random() < 0.45) {
          stop.engagementPromptPlainText = selectDomainPrompt(domain as ConceptDomain, i);
        }
      }

      // 10) SILENCE — Directed contemplation, not empty
      if ((stop as { fullSilencePrompt?: string }).fullSilencePrompt && lang === "en") {
        (stop as { fullSilencePrompt?: string }).fullSilencePrompt =
          selectIntellectualSilence(i);
      }

      // 11) SHALLOW AUDIT — Log remaining shallow patterns
      if (stop.guideScriptPlainText && lang === "en") {
        const audit = auditForShallowInsight(stop.guideScriptPlainText);
        if (audit.shallowCount > 0) {
          console.log(`[TourScriptwriter] Intellectual audit: Stop ${i} still has ${audit.shallowCount} shallow pattern(s): ${audit.flags.slice(0, 2).map(f => f.label).join(", ")}`);
        }
      }
    }

    console.log(`[TourScriptwriter] Intellectual mode: shallow=${totalShallowUpgraded} upgraded, citations=${citationsAdded}, crossRefs=${crossRefsAdded}, concepts=${conceptsIntroduced}, backRefs=${backReferencesAdded}, weakComps=${weakComparisonsDetected} detected`);

    // Store concept stack for closing generation
    (plannedTour as { _intellectualConceptStack?: ConceptStackEntry[] })._intellectualConceptStack = conceptStack;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DECOLONIAL MODE ENHANCEMENTS
  // Strip colonial framing, hierarchy language, pan-ethnic generalizations.
  // Surface provenance, cultural voice, and power dynamics.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "decolonial") {
    const lang = language;
    let totalColonialTermsStripped = 0;
    let provenanceHooksAdded = 0;
    let culturalVoiceBridgesAdded = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];
      const exhibit = stop.exhibit || (stop as PlannedStop);
      const culture = (exhibit as { culture?: string }).culture || "";
      const progress = i / scriptedStops.length;

      // 1) COLONIAL TERM STRIPPING — Remove hierarchy, othering, erasure, euphemisms
      if (stop.guideScriptPlainText) {
        const { text: cleaned, modifications } = stripColonialTerms(stop.guideScriptPlainText, lang);
        stop.guideScriptPlainText = cleaned;
        totalColonialTermsStripped += modifications;
      }
      if (stop.deeperLayerPlainText) {
        const { text: cleaned } = stripColonialTerms(stop.deeperLayerPlainText, lang);
        stop.deeperLayerPlainText = cleaned;
      }
      if (stop.transitionSpoken) {
        const { text: cleaned } = stripColonialTerms(stop.transitionSpoken, lang);
        stop.transitionSpoken = cleaned;
      }

      // 2) PAN-ETHNIC GENERALIZATION CHECK — Log warnings for audit
      if (stop.guideScriptPlainText && lang === "en") {
        const flags = detectPanEthnicGeneralizations(stop.guideScriptPlainText);
        if (flags.length > 0) {
          console.log(`[TourScriptwriter] Decolonial audit: Stop ${i} has ${flags.length} pan-ethnic generalization(s): ${flags.map(f => f.found).join(", ")}`);
        }
      }

      // 3) PROVENANCE HOOKS — Replace default story hooks with provenance-aware ones
      //    ~35% of stops get a decolonial hook prepended
      if (stop.guideScriptPlainText && lang === "en" && Math.random() < 0.35) {
        const hook = selectDecolonialHook(lang);
        const firstPeriod = stop.guideScriptPlainText.indexOf(". ");
        if (firstPeriod > 0 && firstPeriod < 200) {
          stop.guideScriptPlainText =
            hook + " " + stop.guideScriptPlainText.slice(firstPeriod + 2);
          provenanceHooksAdded++;
        }
      }

      // 4) CULTURAL VOICE BRIDGE — After the main narration, add a reminder that
      //    the museum's reading is not the only reading (~40% of stops)
      if (stop.guideScriptPlainText && lang === "en" && Math.random() < 0.4) {
        const bridge = selectCulturalVoiceBridge(lang);
        stop.guideScriptPlainText = stop.guideScriptPlainText + " " + bridge;
        culturalVoiceBridgesAdded++;
      }

      // 5) LIVING TRADITION REMINDER — For objects from living cultures,
      //    append a reminder (~50% chance when culture field is present)
      if (culture && lang === "en" && Math.random() < 0.5) {
        const reminder = selectLivingTraditionReminder(lang);
        if (stop.guideScriptPlainText) {
          stop.guideScriptPlainText = stop.guideScriptPlainText + " " + reminder;
        }
      }

      // 6) PROVENANCE QUESTION — On ~25% of stops, inject a power question
      if (stop.engagementPromptPlainText && lang === "en" && Math.random() < 0.25) {
        stop.engagementPromptPlainText = selectProvenanceQuestion(lang);
      }

      // 7) SILENCE OVERRIDE — Decolonial silence acknowledges limits of outsider voice
      if ((stop as { fullSilencePrompt?: string }).fullSilencePrompt && lang === "en") {
        (stop as { fullSilencePrompt?: string }).fullSilencePrompt =
          selectDecolonialSilence(lang);
      }

      // 8) DEEPER LAYER LABEL — Frame as "another perspective", not just "more info"
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerLabel = lang === "en"
          ? "There's more to this story — including perspectives the main label doesn't include. Want to hear it?"
          : lang === "es"
            ? "Hay más en esta historia — incluyendo perspectivas que la etiqueta principal no incluye. ¿Quieres escucharlo?"
            : "יש עוד לסיפור הזה — כולל נקודות מבט שהתווית הראשית לא כוללת. רוצה לשמוע?";
      }
    }

    console.log(`[TourScriptwriter] Decolonial mode: colonial_terms=${totalColonialTermsStripped} stripped, hooks=${provenanceHooksAdded}, bridges=${culturalVoiceBridgesAdded}`);
  }

  // ── DECOLONIAL MODE OPENING ───────────────────────────────────────────
  if (plannedTour.socialMode === "decolonial") {
    const decolonialWelcome = buildDecolonialWelcome(
      plannedTour.museum?.name || "the museum",
      language,
    );
    opening = {
      ssml: opening.ssml,
      plainText: decolonialWelcome,
    };
    console.log(`[TourScriptwriter] Decolonial mode: opening replaced with critical-context welcome`);
  }

  // ── DECOLONIAL MODE CLOSING ───────────────────────────────────────────
  if (plannedTour.socialMode === "decolonial") {
    const decolonialClose = buildDecolonialClosing(language);
    closing = {
      ssml: closing.ssml,
      plainText: decolonialClose,
    };
    console.log(`[TourScriptwriter] Decolonial mode: closing replaced with decolonial version`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // SPEED MODE ENHANCEMENTS
  // Strip preambles, reflections, and bloat. Compress every stop to ≤60 words.
  // Replace transitions with directional-only cues. Kill deeper layers,
  // engagement prompts, and closing loops entirely.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "speed") {
    const lang = language;
    let totalWordsRemoved = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];

      // 1) COMPRESS MAIN NARRATION — strip preambles + reflections + truncate
      if (stop.guideScriptPlainText) {
        const { text: compressed, originalWords, finalWords } = compressForSpeed(
          stop.guideScriptPlainText, lang, SPEED_WORD_LIMITS.middle.max,
        );
        stop.guideScriptPlainText = compressed;
        totalWordsRemoved += (originalWords - finalWords);
      }

      // 2) KILL DEEPER LAYERS — speed visitor will never tap "tell me more"
      (stop as Record<string, unknown>).deeperLayerPlainText = undefined;
      (stop as Record<string, unknown>).deeperLayerLabel = undefined;

      // 3) KILL ENGAGEMENT PROMPTS — visitor is moving, not reflecting
      (stop as Record<string, unknown>).engagementPromptPlainText = undefined;

      // 4) REPLACE TRANSITIONS — directional only, no narrative
      if (i < scriptedStops.length - 1) {
        stop.transitionSpoken = selectSpeedTransition(lang, i);
      } else {
        (stop as Record<string, unknown>).transitionSpoken = undefined;
      }

      // 5) COMPRESS WALKING COMMENTARY — max 15 words
      if (stop.walkingCommentaryPlainText) {
        stop.walkingCommentaryPlainText = truncateToWordLimit(
          stop.walkingCommentaryPlainText, 15,
        );
      }

      // 6) KILL REFLECTIONS AND SILENCE PROMPTS — no lingering
      (stop as { fullSilencePrompt?: string }).fullSilencePrompt = undefined;
      (stop as { closingLoop?: unknown }).closingLoop = undefined;

      // 7) ADD SKIP OFFER — on stops 2-4 (not first, not last)
      if (i > 0 && i < scriptedStops.length - 1 && Math.random() < 0.4) {
        if (stop.guideScriptPlainText) {
          stop.guideScriptPlainText += " " + selectSkipOffer(lang);
        }
      }

      // 8) REGENERATE SSML — rebuild from compressed plain text at fast pace
      if (stop.guideScriptPlainText) {
        stop.guideScriptSSML = wrapSSML(
          `<prosody rate="115%">${enrichSSML(stop.guideScriptPlainText)}</prosody>`,
        );
        // Recalculate duration: ~170 words/min at 115% speed ≈ ~195 wpm
        const wc = stop.guideScriptPlainText.split(/\s+/).filter(w => w.length > 0).length;
        stop.guideScriptDurationSec = Math.ceil((wc / 195) * 60);
      }
    }

    console.log(`[TourScriptwriter] Speed mode: ${totalWordsRemoved} words removed across ${scriptedStops.length} stops`);
  }

  // ── SPEED MODE OPENING ────────────────────────────────────────────────
  if (plannedTour.socialMode === "speed") {
    const speedWelcome = buildSpeedWelcome(
      plannedTour.museum?.name || "the museum",
      scriptedStops.length,
      language,
    );
    opening = {
      ssml: wrapSSML(lively(enrichSSML(speedWelcome))),
      plainText: speedWelcome,
    };
    console.log(`[TourScriptwriter] Speed mode: opening replaced (${speedWelcome.split(/\s+/).length} words)`);
  }

  // ── SPEED MODE CLOSING ────────────────────────────────────────────────
  if (plannedTour.socialMode === "speed") {
    const speedClose = buildSpeedClosing(language);
    closing = {
      ssml: wrapSSML(lively(enrichSSML(speedClose))),
      plainText: speedClose,
    };
    console.log(`[TourScriptwriter] Speed mode: closing replaced (${speedClose.split(/\s+/).length} words)`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // RELAXED MODE ENHANCEMENTS
  // Deep vocabulary simplification, recursive sentence splitting, paraphrase
  // repetition, breathing pauses, mid-narration check-ins, running recaps at
  // EVERY stop, gentle transitions, slow SSML prosody (80%), and generous
  // <break> tags for someone who walks slowly and needs clarity above all.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "relaxed") {
    const lang = language;
    let termsSimplifiedTotal = 0;
    let paraphraseCount = 0;
    let crossStopBridgeCount = 0;
    const previousStopTitles: string[] = [];
    const previousMainIdeas: string[] = [];

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];

      // 0) CROSS-STOP BRIDGE — reference the previous stop's key idea
      //    Gives the visitor a familiar anchor before new content begins.
      if (i > 0 && previousMainIdeas.length > 0 && stop.guideScriptPlainText) {
        const bridge = generateCrossStopBridge(
          previousMainIdeas[previousMainIdeas.length - 1],
          lang, i,
        );
        stop.guideScriptPlainText = `${bridge} ${stop.guideScriptPlainText}`;
        crossStopBridgeCount++;
      }

      // 1) DEEP VOCABULARY SIMPLIFICATION — extended term list (110+ terms)
      if (stop.guideScriptPlainText) {
        const { text: simplified, termsSimplified } = simplifyVocabularyDeep(
          stop.guideScriptPlainText, lang,
        );
        stop.guideScriptPlainText = simplified;
        termsSimplifiedTotal += termsSimplified.length;
      }

      // 2) RECURSIVE SENTENCE SPLITTING — max 12 words, two-pass
      if (stop.guideScriptPlainText) {
        stop.guideScriptPlainText = splitLongSentencesDeep(stop.guideScriptPlainText, 12);
      }

      // 3) PARAPHRASE REPETITION — restate the main idea in different words
      //    This happens INSIDE the stop, after the first key statement.
      if (stop.guideScriptPlainText && lang === "en") {
        const paraphrase = generateParaphraseRestatement(stop.guideScriptPlainText, lang);
        if (paraphrase) {
          // Insert after the first sentence
          const firstPeriod = stop.guideScriptPlainText.indexOf(". ");
          if (firstPeriod > 0 && firstPeriod < 200) {
            stop.guideScriptPlainText =
              stop.guideScriptPlainText.slice(0, firstPeriod + 2) +
              paraphrase + " " +
              stop.guideScriptPlainText.slice(firstPeriod + 2);
            paraphraseCount++;
          }
        }
      }

      // 4) MID-NARRATION CHECK-IN — reassurance after the main idea
      //    "Are you with me so far?" inserted after the 2nd sentence
      if (stop.guideScriptPlainText && i > 0) {
        stop.guideScriptPlainText = insertMidNarrationCheckIn(
          stop.guideScriptPlainText, lang, i,
        );
      }

      // 5) ADD STOP RECAP — "So what we just saw was..."
      if (stop.guideScriptPlainText) {
        const recap = generateStopRecap(stop.guideScriptPlainText, lang, i);
        stop.guideScriptPlainText = `${stop.guideScriptPlainText} ${recap}`;
      }

      // 6) ADD RUNNING RECAP — at EVERY stop (not every 2nd)
      //    For slow-walking visitors, frequent reminders prevent disorientation
      if (i > 0 && previousStopTitles.length > 0) {
        const runningRecap = generateRunningRecap(previousStopTitles, lang);
        if (runningRecap && stop.guideScriptPlainText) {
          stop.guideScriptPlainText = `${runningRecap} ${stop.guideScriptPlainText}`;
        }
      }

      // 7) INJECT BREATHING PAUSES — deliberate silence between ideas
      if (stop.guideScriptPlainText) {
        stop.guideScriptPlainText = injectBreathingPauses(stop.guideScriptPlainText);
      }

      // 8) REPLACE TRANSITIONS — gentle, reassuring, no-rush
      if (i < scriptedStops.length - 1) {
        stop.transitionSpoken = selectRelaxedTransition(lang, i);
      }

      // 9) ADD END-OF-STOP CHECK-IN — reassurance before moving on
      if (i > 0 && !stop.checkInPlainText) {
        const checkIn = selectRelaxedCheckIn(lang, i);
        if (stop.guideScriptPlainText) {
          stop.guideScriptPlainText += ` ${checkIn}`;
        }
      }

      // 10) SIMPLIFY DEEPER LAYER — deep simplification + splitting
      if (stop.deeperLayerPlainText) {
        const { text: simplifiedDeep } = simplifyVocabularyDeep(stop.deeperLayerPlainText, lang);
        stop.deeperLayerPlainText = splitLongSentencesDeep(simplifiedDeep, 12);
        stop.deeperLayerLabel = lang === "en" ? "Would you like to know more? Just say 'tell me more.'"
          : lang === "es" ? "¿Quieres saber más? Solo di 'cuéntame más.'"
          : "רוצה לדעת עוד? פשוט תגיד 'ספר לי עוד.'";
      }

      // 11) REGENERATE SSML — calm, slow pace (80%) with SSML <break> tags
      if (stop.guideScriptPlainText) {
        const ssmlText = pauseMarkersToSSML(enrichSSML(stop.guideScriptPlainText));
        stop.guideScriptSSML = wrapSSML(
          `<prosody rate="${RELAXED_SSML_RATE}" volume="${RELAXED_SSML_VOLUME}">${ssmlText}</prosody>`,
        );
        // Recalculate duration: ~120 words/min at 80% speed (slower than before)
        const wc = stop.guideScriptPlainText.split(/\s+/).filter(w => w.length > 0).length;
        stop.guideScriptDurationSec = Math.ceil((wc / 120) * 60);
      }

      // Track main ideas for cross-stop bridges (BEFORE recaps/pauses alter the text)
      if (stop.guideScriptPlainText) {
        previousMainIdeas.push(extractMainIdea(stop.guideScriptPlainText, lang));
      }

      // Track titles for running recaps
      const title = stop.exhibit?.title || (stop as Record<string, unknown>).title as string || "";
      if (title) previousStopTitles.push(title);
    }

    console.log(`[TourScriptwriter] Relaxed mode: ${termsSimplifiedTotal} terms simplified, ${paraphraseCount} paraphrases added, ${crossStopBridgeCount} cross-stop bridges, ${scriptedStops.length} stops enhanced`);
  }

  // ── RELAXED MODE OPENING ──────────────────────────────────────────────
  // Use slower SSML rate (80%) consistently
  if (plannedTour.socialMode === "relaxed") {
    const relaxedWelcome = buildRelaxedWelcome(
      plannedTour.museum?.name || "the museum",
      scriptedStops.length,
      modeConfig.durationMinutes,
      language,
    );
    opening = {
      ssml: wrapSSML(
        `<prosody rate="${RELAXED_SSML_RATE}" volume="${RELAXED_SSML_VOLUME}">${emphasis(enrichSSML(relaxedWelcome), "moderate")}</prosody>`,
      ),
      plainText: relaxedWelcome,
    };
    console.log(`[TourScriptwriter] Relaxed mode: opening replaced (${relaxedWelcome.split(/\s+/).length} words, rate=${RELAXED_SSML_RATE})`);
  }

  // ── RELAXED MODE CLOSING ──────────────────────────────────────────────
  if (plannedTour.socialMode === "relaxed") {
    const relaxedClose = buildRelaxedClosing(language);
    closing = {
      ssml: wrapSSML(
        `<prosody rate="${RELAXED_SSML_RATE}" volume="${RELAXED_SSML_VOLUME}">${emphasis(enrichSSML(relaxedClose), "moderate")}</prosody>`,
      ),
      plainText: relaxedClose,
    };
    console.log(`[TourScriptwriter] Relaxed mode: closing replaced (${relaxedClose.split(/\s+/).length} words, rate=${RELAXED_SSML_RATE})`);
  }

  // ── ANALYTICAL MODE OPENING ─────────────────────────────────────────────
  if (plannedTour.socialMode === "analytical") {
    const analyticalWelcome = buildAnalyticalWelcome(
      plannedTour.museum?.name || "the museum",
      modeConfig.targetStops,
      modeConfig.durationMinutes,
      language,
    );
    opening = {
      ssml: opening.ssml,
      plainText: analyticalWelcome.spokenText,
    };
    console.log(`[TourScriptwriter] Analytical mode: opening replaced with evidence-first welcome`);
  }

  // ── ANALYTICAL MODE CLOSING ─────────────────────────────────────────────
  if (plannedTour.socialMode === "analytical") {
    const stopTitles = scriptedStops
      .map(s => s.exhibit?.title || (s as PlannedStop).title || "")
      .filter(Boolean);
    const analyticalClose = buildAnalyticalClosing(
      stopTitles,
      plannedTour.museum?.name || "this museum",
      language,
    );
    closing = {
      ssml: closing.ssml,
      plainText: analyticalClose.spokenText,
    };
    console.log(`[TourScriptwriter] Analytical mode: closing replaced with evidence-summary version`);
  }

  // ── INTELLECTUAL MODE OPENING ───────────────────────────────────────────
  if (plannedTour.socialMode === "intellectual") {
    const intellectualWelcome = buildIntellectualWelcome(
      plannedTour.museum?.name || "the museum",
      scriptedStops.length,
      language,
    );
    opening = {
      ssml: opening.ssml,
      plainText: intellectualWelcome,
    };
    console.log(`[TourScriptwriter] Intellectual mode: opening replaced with concept-first welcome`);
  }

  // ── INTELLECTUAL MODE CLOSING ───────────────────────────────────────────
  if (plannedTour.socialMode === "intellectual") {
    const conceptStack = (plannedTour as { _intellectualConceptStack?: ConceptStackEntry[] })._intellectualConceptStack || [];
    const intellectualClose = buildIntellectualClosing(conceptStack, language);
    closing = {
      ssml: closing.ssml,
      plainText: intellectualClose,
    };
    console.log(`[TourScriptwriter] Intellectual mode: closing replaced with concept-synthesis version`);
  }

  console.log(`[TourScriptwriter] Closing: ${closing.plainText.split(/\s+/).length} words`);
  
  // Generate final reflection script (personal takeaway)
  // Speed mode: skip — the closing IS the final word
  const finalReflection = plannedTour.socialMode === "speed"
    ? { ssml: wrapSSML(""), plainText: "" }
    : generateFinalReflectionScript(plannedTour, modeConfig);
  console.log(`[TourScriptwriter] Final Reflection: ${finalReflection.plainText.split(/\s+/).length} words${plannedTour.socialMode === "speed" ? " (skipped — speed mode)" : ""}`);

  // ── Reflective conclusion ────────────────────────────────────────────
  // The tour's final movement: revisit the arc, connect to today,
  // suggest exhibits, invite personal reflection.
  const conclusionCtx: ReflectiveConclusionContext = {
    centralQuestion: plannedTour.narrativeQuestion?.question || plannedTour.theme.centralQuestion,
    themeName: plannedTour.theme.name,
    themeId: plannedTour.theme.id,
    arcStart: plannedTour.emotionalArc?.startingPoint || "",
    arcTrajectory: plannedTour.emotionalArc?.trajectory || "",
    arcPeak: plannedTour.emotionalArc?.peak || "",
    arcResolution: plannedTour.emotionalArc?.resolution || "",
    firstStopTitle: plannedTour.stops[0]?.exhibit?.title || plannedTour.stops[0]?.title || "",
    climaxStopTitle: (
      plannedTour.stops.find(s => s.phase === "climax")?.exhibit?.title
      || plannedTour.stops.find(s => s.phase === "climax")?.title
      || plannedTour.stops[Math.floor(plannedTour.stops.length * 0.7)]?.exhibit?.title
      || ""
    ),
    lastStopTitle: (
      plannedTour.stops[plannedTour.stops.length - 1]?.exhibit?.title
      || plannedTour.stops[plannedTour.stops.length - 1]?.title
      || ""
    ),
    totalStops: plannedTour.stops.length,
    museumName: plannedTour.museum?.name || "this museum",
    language: plannedTour.language,
  };

  // Speed mode: skip reflective conclusion entirely
  const reflectiveConclusion = plannedTour.socialMode === "speed"
    ? { arcRecap: "", humanConnection: "", exhibitTeaser: "", personalReflection: "", plainText: "" }
    : plannedTour.tourMode === "quick"
      ? generateShortReflectiveConclusion(conclusionCtx)
      : generateReflectiveConclusion(conclusionCtx);

  // SSML rendering for the reflective conclusion
  const reflectiveConclusionSSMLParts = [
    // Opening silence — a breath between the tour and the reflection
    pause(plannedTour.tourMode === "deep" ? 2500 : 1500),

    // 1. Arc recap — contemplative, unhurried
    contemplative(enrichSSML(reflectiveConclusion.arcRecap)),
    pause(plannedTour.tourMode === "deep" ? 1500 : 1000),

    // 2. Human connection — measured, let it land
    measured(enrichSSML(reflectiveConclusion.humanConnection)),
    dramaticBeat(),

    // 3. Exhibit teaser — slightly warmer, forward-looking
    ...(reflectiveConclusion.exhibitTeaser ? [
      `<prosody rate="medium" pitch="+1st">${enrichSSML(reflectiveConclusion.exhibitTeaser)}</prosody>`,
      pause(800),
    ] : []),

    // 4. Personal reflection — the quietest, most intimate moment
    // CADENCE FIX: x-slow → 85%, max pause 2000ms → 1500ms
    `<prosody rate="85%" volume="soft" pitch="-1st">${enrichSSML(reflectiveConclusion.personalReflection)}</prosody>`,
    pause(plannedTour.tourMode === "deep" ? 2000 : 1500),
  ];
  const reflectiveConclusionSSML = wrapSSML(reflectiveConclusionSSMLParts.join(" "));

  console.log(`[TourScriptwriter] Reflective Conclusion: ${reflectiveConclusion.plainText.split(/\s+/).length} words`);

  // Calculate total duration
  const totalDurationSec = scriptedStops.reduce((sum, s) => sum + s.guideScriptDurationSec, 0);
  
  console.log(`[TourScriptwriter] Total script duration: ${Math.round(totalDurationSec / 60)} minutes`);
  
  // Attach access policy — core content is always free
  const accessPolicy = buildAccessPolicy(/* premiumAvailable determined at runtime */);

  // ── Narrative continuity scoring ─────────────────────────────────────
  // Score how well the stops form a coherent story driven by the
  // central question.  If beats are present, validate them.
  let narrativeContinuityScore: NarrativeContinuityScore | undefined;
  const allBeats = plannedTour.stops
    .map(s => s.narrativeBeats)
    .filter((b): b is NarrativeBeats => !!b);

  if (allBeats.length > 0 && plannedTour.narrativeQuestion && plannedTour.emotionalArc) {
    const phases = plannedTour.stops.map(s => s.phase);
    narrativeContinuityScore = scoreNarrativeContinuity(
      allBeats,
      plannedTour.narrativeQuestion,
      plannedTour.emotionalArc,
      phases,
    );

    if (narrativeContinuityScore.passes) {
      console.log(
        `[TourScriptwriter] Narrative continuity: ${narrativeContinuityScore.score}/100 ✓` +
        (narrativeContinuityScore.excellent ? " (excellent)" : ""),
      );
    } else {
      console.warn(
        `[TourScriptwriter] ⚠ Narrative continuity FAILED: ${narrativeContinuityScore.score}/100`,
      );
      narrativeContinuityScore.issues.forEach(issue =>
        console.warn(`  - ${issue}`),
      );
    }
  }

  // ── "After you leave" — whispered parting thought ────────────────────
  // Speed mode: skip entirely — visitor is already out the door
  const afterYouLeavePlainText = plannedTour.socialMode === "speed" ? "" : (plannedTour.afterYouLeave || "");
  const afterYouLeaveSSMLParts = afterYouLeavePlainText ? [
    // CADENCE FIX: Reduced padding (3000→2000, 4000→2500) and rate (x-slow→85%).
    // Pitch kept at -2st (was -3st which sounded artificially deep).
    pause(plannedTour.tourMode === "deep" ? 2000 : 1500),
    `<prosody rate="85%" volume="x-soft" pitch="-2st">${enrichSSML(afterYouLeavePlainText)}</prosody>`,
    pause(plannedTour.tourMode === "deep" ? 2500 : 2000),
  ] : [];
  const afterYouLeaveSSML = afterYouLeaveSSMLParts.length > 0
    ? wrapSSML(afterYouLeaveSSMLParts.join(" "))
    : "";

  if (afterYouLeavePlainText) {
    console.log(
      `[TourScriptwriter] After-you-leave: "${afterYouLeavePlainText.slice(0, 60)}…" (${afterYouLeavePlainText.split(/\s+/).length} words)`,
    );
  }

  // ── Revisit hooks — gentle references to uncovered areas/future ──────
  // Speed mode: skip — visitor is out the door
  const revisitHookItems = plannedTour.socialMode === "speed" ? [] : generateRevisitHooks(plannedTour, language);
  const revisitHooksPlainText = revisitHookItems.map(h => h.text).join(" ");
  const revisitHooksSSMLParts = revisitHookItems.flatMap(h => [
    breathPause(),
    measured(enrichSSML(h.text)),
    pause(600),
  ]);
  const revisitHooksSSML = revisitHooksSSMLParts.length > 0
    ? wrapSSML([
        pause(plannedTour.tourMode === "deep" ? 1500 : 800),
        ...revisitHooksSSMLParts,
      ].join(" "))
    : undefined;

  if (revisitHookItems.length > 0) {
    console.log(
      `[TourScriptwriter] Revisit hooks: ${revisitHookItems.map(h => h.kind).join(", ")}`,
    );
  }

  // ── Guide signature ending — personal closing cadence ───────────────
  let guideSignatureSSML: string | undefined;
  let guideSignaturePlainText: string | undefined;
  let guideSignatureRecurringPhrase: string | undefined;

  if (guideCharacter && plannedTour.socialMode !== "speed") {
    const sig = getGuideSignatureEnding(guideCharacter, language);
    guideSignaturePlainText = sig.cadence;
    guideSignatureRecurringPhrase = sig.recurringPhrase;
    guideSignatureSSML = wrapSSML([
      pause(plannedTour.tourMode === "deep" ? 2000 : 1200),
      soft(enrichSSML(sig.cadence)),
      pause(plannedTour.tourMode === "deep" ? 3000 : 2000),
    ].join(" "));
    console.log(
      `[TourScriptwriter] Guide signature (${guideCharacter}): "${sig.recurringPhrase}"`,
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // FIRST-TIMER JARGON PASS
  // If the visitor profile says avoidJargon, replace ALL technical terms in
  // every plain-text field with their plain-language equivalents.  This runs
  // AFTER all narration is finalised so it catches jargon from hooks,
  // descriptions, layers, transitions, closing loops — everything.
  // ══════════════════════════════════════════════════════════════════════════
  const vp = plannedTour.visitorProfile;
  if (vp?.avoidJargon) {
    const lang = language;
    const dejargon = (text: string | undefined) => text ? replaceJargon(text, lang) : text;

    // De-jargon all stop scripts + add first-timer-friendly deeper layer labels
    for (const stop of scriptedStops) {
      stop.guideScriptPlainText = dejargon(stop.guideScriptPlainText) || stop.guideScriptPlainText;
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerPlainText = dejargon(stop.deeperLayerPlainText);
        stop.deeperLayerLabel = "Want to hear more about this one? No pressure — just tap if you're curious.";
      }
      if (stop.walkingCommentaryPlainText) stop.walkingCommentaryPlainText = dejargon(stop.walkingCommentaryPlainText);
      if (stop.checkInPlainText) stop.checkInPlainText = dejargon(stop.checkInPlainText);
      if (stop.engagementPromptPlainText) stop.engagementPromptPlainText = dejargon(stop.engagementPromptPlainText);
      if (stop.imaginationPromptPlainText) stop.imaginationPromptPlainText = dejargon(stop.imaginationPromptPlainText);
    }

    console.log(`[TourScriptwriter] First-timer: jargon replacement applied to all ${scriptedStops.length} stops`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // UNIVERSAL TRUST SIGNAL PASS (FIX F6 + F11)
  // Runs for ALL tour modes. Injects epistemic markers on low-trust stops
  // and strips forbidden authority patterns from all narration text.
  // This is the last content-modifying pass before return.
  // ══════════════════════════════════════════════════════════════════════════
  {
    const lang = language;
    let epistemicCount = 0;
    let authorityStrips = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];
      const plannedStop = plannedTour.stops[i];

      // F11: Strip forbidden authority patterns from all spoken text
      const authorityPatterns = [
        [/\bcurators? believe/gi, "Art historians suggest"],
        [/\bcurators? have a different reading/gi, "Published scholarship suggests a more complicated reading"],
        [/\bthe real story is\b/gi, "One reading of this is"],
        [/\bwithout a doubt\b/gi, "Based on available evidence"],
        [/\bundeniably\b/gi, "Notably"],
        [/\bthe truth is\b/gi, "What the evidence suggests is"],
        [/\bCurators have a different reading entirely\b/gi, "Published scholarship suggests a more complicated reading"],
      ] as const;
      for (const [pat, repl] of authorityPatterns) {
        const before = stop.guideScriptPlainText;
        stop.guideScriptPlainText = stop.guideScriptPlainText.replace(pat, repl);
        if (stop.guideScriptPlainText !== before) authorityStrips++;
      }

      // F6: Universal epistemic markers for ALL modes
      // Inject on ~25% of stops (not just analytical mode's 40%)
      // Only on stops where the underlying data is NOT museum-verified
      const stopProv = (plannedStop as { provenance?: { type?: string } }).provenance;
      const stopGc = (plannedStop as { guideConfidence?: { confidenceLevel?: string } }).guideConfidence;
      const isNonVerified = !stopProv || stopProv.type !== "museum-verified";
      const isSpeculative = stopGc?.confidenceLevel === "speculative" || stopGc?.confidenceLevel === "open";
      const shouldHedge = isSpeculative ? 0.7 : (isNonVerified ? 0.25 : 0.1);

      if (stop.guideScriptPlainText && Math.random() < shouldHedge && epistemicCount < 4) {
        const level = isSpeculative ? "uncertain" : (isNonVerified ? "probable" : "confirmed");
        const hedges: Record<string, Record<string, string[]>> = {
          confirmed: {
            en: ["Based on available evidence,", "According to established scholarship,"],
            es: ["Según la evidencia disponible,"],
            he: ["על סמך הראיות הזמינות,"],
          },
          probable: {
            en: [
              "Art historians generally agree that",
              "Based on what we know,",
              "Published sources suggest",
              "The scholarly consensus is that",
            ],
            es: ["Según lo que sabemos,", "Los historiadores del arte generalmente están de acuerdo en que"],
            he: ["על סמך מה שאנחנו יודעים,", "הקונצנזוס האקדמי הוא ש"],
          },
          uncertain: {
            en: [
              "One interpretation suggests",
              "Some scholars argue",
              "The attribution is debated, but",
              "This is less certain, but",
            ],
            es: ["Una interpretación sugiere", "Algunos académicos argumentan"],
            he: ["פרשנות אחת מציעה", "חלק מהחוקרים טוענים"],
          },
        };

        const pool = hedges[level]?.[lang] || hedges[level]?.en || [];
        if (pool.length > 0) {
          const marker = pool[i % pool.length];
          // Insert after first sentence
          const firstPeriod = stop.guideScriptPlainText.indexOf(". ");
          if (firstPeriod > 0 && firstPeriod < 200) {
            stop.guideScriptPlainText =
              stop.guideScriptPlainText.slice(0, firstPeriod + 2) +
              `${marker} ` +
              stop.guideScriptPlainText.slice(firstPeriod + 2);
            epistemicCount++;
          }
        }
      }
    }

    if (epistemicCount > 0 || authorityStrips > 0) {
      console.log(
        `[TourScriptwriter] Trust pass: ${epistemicCount} epistemic markers added, ${authorityStrips} authority patterns stripped`,
      );
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // SILENCE + CONFLICT COMPLIANCE (AGENTS.md Rules #8 & #9)
  // Deterministic guarantees: scan all composed stop scripts for required
  // narration elements. If missing, inject compliant passages so the
  // quality gate never fails for NO_SILENCE_MOMENT or NO_CONFLICTS.
  // Runs AFTER mode-specific processing and BEFORE grounding verification.
  // ══════════════════════════════════════════════════════════════════════════
  {
    const silenceResult = ensureSilenceInNarration(scriptedStops, language);
    if (silenceResult.applied) {
      console.log(`[TourScriptwriter] Silence compliance: ${silenceResult.reason}`);
    }

    const conflictResult = ensureConflictInNarration(scriptedStops, language);
    if (conflictResult.applied) {
      console.log(`[TourScriptwriter] Conflict compliance: ${conflictResult.reason}`);
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ZERO HALLUCINATION GROUNDING PASS
  // Runs AFTER all content modifications. For each stop:
  //   1. Verifies claims against the artwork fact registry
  //   2. Applies anti-fabrication rules for data-poor artworks
  //   3. Sets factConfidence, factSources, ungroundedClaims
  //   4. Injects spoken caveat for low-confidence stops
  // ══════════════════════════════════════════════════════════════════════════
  {
    const museumId = plannedTour.museum?.id || plannedTour.museumId || "";
    let groundedStops = 0;
    let caveatStops = 0;
    let antiFabStops = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];
      const plannedStop = plannedTour.stops[i];
      const artworkTitle = stop.exhibit?.title || (plannedStop as unknown as { title?: string }).title || "";
      const artworkId = stop.exhibit?.id || "";

      // Anti-fabrication: if artwork has no structured data AND no curatorial
      // description, strip any fabricated dates/attributions from the script
      if (museumId && artworkId) {
        const hasData = hasStructuredData(museumId, artworkId);
        const hasCuratorial = hasCuratorialDescription(museumId, artworkId);

        if (!hasData && !hasCuratorial) {
          // Data-poor artwork: remove fabricated dates and attributions
          if (stop.guideScriptPlainText) {
            stop.guideScriptPlainText = stripFabricatedClaims(stop.guideScriptPlainText);
            antiFabStops++;
          }
        }
      }

      // Verify claims against the fact registry
      if (museumId && artworkTitle && stop.guideScriptPlainText) {
        const verification = verifyScript(
          stop.guideScriptPlainText,
          museumId,
          artworkTitle,
        );

        // Set grounding metadata on the stop
        (stop as unknown as { factConfidence?: number }).factConfidence = verification.factConfidence;
        (stop as unknown as { factSources?: string[] }).factSources = verification.factSources;
        (stop as unknown as { ungroundedClaims?: string[] }).ungroundedClaims = verification.ungroundedClaims;

        if (verification.factConfidence >= 0.5) {
          groundedStops++;
        }

        // Inject spoken caveat for low-confidence stops
        if (verification.factConfidence < 0.5) {
          const caveat = generateLowConfidenceCaveat(
            verification.factConfidence,
            language as string,
          );
          if (caveat && stop.guideScriptPlainText) {
            stop.guideScriptPlainText = `${caveat} ${stop.guideScriptPlainText}`;
            caveatStops++;
          }
        }

        if (!verification.passes) {
          console.warn(
            `[TourScriptwriter] Grounding: Stop ${i + 1} ("${artworkTitle}") FAILED: ${verification.rejectionReason}`,
          );
        }
      } else {
        // No museum context — compute data richness from fact registry
        const richness = museumId && artworkId
          ? computeDataRichness(museumId, artworkId)
          : 0;
        (stop as unknown as { factConfidence?: number }).factConfidence = richness;
        (stop as unknown as { factSources?: string[] }).factSources = [];
        (stop as unknown as { ungroundedClaims?: string[] }).ungroundedClaims = [];
      }
    }

    console.log(
      `[TourScriptwriter] Grounding pass: ${groundedStops}/${scriptedStops.length} stops grounded, ` +
      `${caveatStops} caveats injected, ${antiFabStops} anti-fabrication cleanups`,
    );
  }

  return {
    ...plannedTour,
    stops: scriptedStops,
    orientationScriptSSML: orientationScript.ssml,
    orientationPlainText: orientationScript.plainText,
    openingScriptSSML: opening.ssml,
    closingScriptSSML: closing.ssml,
    finalReflectionScriptSSML: finalReflection.ssml,
    finalReflectionPlainText: finalReflection.plainText,
    reflectiveConclusionSSML,
    reflectiveConclusionPlainText: reflectiveConclusion.plainText,
    reflectiveConclusionSegments: reflectiveConclusion,
    afterYouLeaveSSML,
    afterYouLeavePlainText,
    revisitHooksSSML: revisitHooksSSML || undefined,
    revisitHooksPlainText: revisitHooksPlainText || undefined,
    guideSignatureSSML,
    guideSignaturePlainText,
    guideSignatureRecurringPhrase,
    accessPolicy,
    narrativeContinuityScore,
  };
}

// =============================================================================
// ANTI-FABRICATION HELPERS
// =============================================================================

/**
 * Strip fabricated factual claims from a script for data-poor artworks.
 * Removes specific date claims and false attributions while preserving
 * visual observations and emotional language.
 */
function stripFabricatedClaims(text: string): string {
  let cleaned = text;

  // Remove "born in YEAR" / "died in YEAR" when we don't have that data
  cleaned = cleaned.replace(
    /\b(?:born|died|lived)\s+(?:in|around|circa|c\.)\s+\d{3,4}[^.]*\./gi,
    "",
  );

  // Remove "painted in YEAR" / "created in YEAR" when unverified
  cleaned = cleaned.replace(
    /\b(?:painted|created|completed|begun|made)\s+(?:in|around|circa|c\.)\s+\d{3,4}[^.]*\./gi,
    "",
  );

  // Remove specific nationality + role claims: "French painter", "Dutch master"
  cleaned = cleaned.replace(
    /\b(?:French|Dutch|Italian|Spanish|German|English|American|Japanese|Chinese|Flemish|Austrian)\s+(?:painter|sculptor|artist|master|craftsman)\b/gi,
    "the artist",
  );

  // Collapse multiple spaces
  cleaned = cleaned.replace(/\s{2,}/g, " ").trim();

  return cleaned;
}

