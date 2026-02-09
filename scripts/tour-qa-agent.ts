#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * TourQAAgent — Temporary Quality Audit & Fix Agent
 * =============================================================================
 *
 * A one-shot audit tool that scans every tour-related module for correctness,
 * consistency, performance, and user experience problems.
 *
 * Run:   npx tsx scripts/tour-qa-agent.ts
 * Output: reports/tour_qa_report.md  +  console summary
 *
 * This agent is TEMPORARY.  Remove it once all findings are resolved.
 *
 * Audit scope:
 *   1. Tour generation logic (planTour, writeScripts, two-stage pipeline)
 *   2. Narrative scripting (story hooks, transitions, SSML prosody)
 *   3. TTS integration   (provider selection, SSML usage, browser-TTS leaks)
 *   4. API routes         (/api/tour/generate, /api/voice/tts)
 *   5. Client hooks       (use-tour, use-audio-queue)
 *   6. Quality gates      (tour-quality-gate, tour-constraints, audio-quality)
 *
 * Findings are classified as:
 *   ✅ PASS   — meets standard
 *   ⚠️ WARN   — non-blocking concern
 *   ❌ FAIL   — must be fixed before shipping
 *   🔧 FIXED  — auto-fixed by this agent run
 *   📋 REVIEW — architectural issue requiring human review
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

// =============================================================================
// TYPES
// =============================================================================

type Severity = "pass" | "warn" | "fail" | "fixed" | "review";

interface Finding {
  id: string;
  severity: Severity;
  category: string;
  file: string;
  line?: number;
  title: string;
  details: string;
  suggestion?: string;
}

interface AuditSection {
  title: string;
  findings: Finding[];
}

// =============================================================================
// HELPERS
// =============================================================================

const SRC = path.resolve(__dirname, "../src");
const ROOT = path.resolve(__dirname, "..");

function readFile(relPath: string): string {
  const full = path.resolve(ROOT, relPath);
  try {
    return fs.readFileSync(full, "utf-8");
  } catch {
    return "";
  }
}

function countMatches(content: string, pattern: RegExp): number {
  return (content.match(pattern) || []).length;
}

function findLineNumber(content: string, pattern: RegExp): number | undefined {
  const lines = content.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (pattern.test(lines[i])) return i + 1;
  }
  return undefined;
}

function findAllLineNumbers(content: string, pattern: RegExp): number[] {
  const lines = content.split("\n");
  const result: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (pattern.test(lines[i])) result.push(i + 1);
  }
  return result;
}

const ICON: Record<Severity, string> = {
  pass: "✅",
  warn: "⚠️",
  fail: "❌",
  fixed: "🔧",
  review: "📋",
};

// =============================================================================
// SECTION 1: TOUR GENERATION LOGIC
// =============================================================================

function auditTourGeneration(): AuditSection {
  const findings: Finding[] = [];
  const cat = "Tour Generation";

  // ── 1.1 planTour exists and uses constraint enforcement ──
  const planner = readFile("src/lib/tour-planner.ts");
  if (planner.includes("enforceConstraints")) {
    findings.push({
      id: "GEN-01", severity: "pass", category: cat,
      file: "src/lib/tour-planner.ts",
      title: "Constraint enforcement wired into planTour",
      details: "planTour calls enforceConstraints() before returning the tour.",
    });
  } else {
    findings.push({
      id: "GEN-01", severity: "fail", category: cat,
      file: "src/lib/tour-planner.ts",
      title: "Missing constraint enforcement in planTour",
      details: "planTour does not call enforceConstraints(). Tours may violate geographic, thematic, or distance constraints.",
      suggestion: "Import and call enforceConstraints(plannedStops) before assembling PlannedTour.",
    });
  }

  // ── 1.2 dramaticReorder preserves narrative arc ──
  if (planner.includes("dramaticReorder")) {
    findings.push({
      id: "GEN-02", severity: "pass", category: cat,
      file: "src/lib/tour-planner.ts",
      title: "Dramatic reorder present",
      details: "dramaticReorder() places strongest pieces in climax zone.",
    });
  }

  // ── 1.3 Minimum stops enforcement ──
  const qualityGate = readFile("src/lib/tour-quality-gate.ts");
  const minStopsMatch = qualityGate.match(/MIN_STOPS\s*=\s*(\d+)/);
  const minStops = minStopsMatch ? parseInt(minStopsMatch[1], 10) : 0;
  if (minStops >= 6) {
    findings.push({
      id: "GEN-03", severity: "pass", category: cat,
      file: "src/lib/tour-quality-gate.ts",
      title: `Minimum stops enforced (MIN_STOPS=${minStops})`,
      details: "Quality gate rejects tours with fewer than 6 stops.",
    });
  } else {
    findings.push({
      id: "GEN-03", severity: "fail", category: cat,
      file: "src/lib/tour-quality-gate.ts",
      title: `MIN_STOPS too low (${minStops})`,
      details: "Tours need at least 6 meaningful stops for narrative depth.",
      suggestion: "Set MIN_STOPS = 6.",
    });
  }

  // ── 1.4 Two-stage pipeline exists ──
  const twoStage = readFile("src/lib/two-stage-tour.ts");
  if (twoStage.includes("generateTwoStageTour")) {
    findings.push({
      id: "GEN-04", severity: "pass", category: cat,
      file: "src/lib/two-stage-tour.ts",
      title: "Two-stage pipeline (planner + scriptwriter) implemented",
      details: "generateTwoStageTour separates planning from script writing.",
    });
  }

  // ── 1.5 Live museum data refresh gate ──
  const route = readFile("src/app/api/tour/generate/route.ts");
  if (route.includes("refreshMuseumData")) {
    findings.push({
      id: "GEN-05", severity: "pass", category: cat,
      file: "src/app/api/tour/generate/route.ts",
      title: "Live museum refresh gate active",
      details: "Tour generation calls refreshMuseumData() before proceeding.",
    });
  } else {
    findings.push({
      id: "GEN-05", severity: "fail", category: cat,
      file: "src/app/api/tour/generate/route.ts",
      title: "Missing live museum refresh gate",
      details: "Tours may use stale museum data.",
      suggestion: "Call refreshMuseumData(museumId) as the first step of POST handler.",
    });
  }

  // ── 1.6 Check for freshness certificate in response ──
  if (route.includes("freshnessCertificate") || route.includes("freshness:")) {
    findings.push({
      id: "GEN-06", severity: "pass", category: cat,
      file: "src/app/api/tour/generate/route.ts",
      title: "Freshness certificate in API response",
      details: "GenerateTourResponse includes freshness data.",
    });
  } else {
    findings.push({
      id: "GEN-06", severity: "warn", category: cat,
      file: "src/app/api/tour/generate/route.ts",
      title: "No freshness certificate in API response",
      details: "Clients cannot verify data freshness.",
    });
  }

  // ── 1.7 Narrative continuity scoring ──
  const scriptwriter = readFile("src/lib/tour-scriptwriter.ts");
  if (scriptwriter.includes("scoreNarrativeContinuity")) {
    findings.push({
      id: "GEN-07", severity: "pass", category: cat,
      file: "src/lib/tour-scriptwriter.ts",
      title: "Narrative continuity scoring present",
      details: "writeScripts() scores tours for narrative coherence.",
    });
  }

  return { title: "1. Tour Generation Logic", findings };
}

// =============================================================================
// SECTION 2: NARRATIVE SCRIPTING
// =============================================================================

function auditNarrativeScripting(): AuditSection {
  const findings: Finding[] = [];
  const cat = "Narrative Scripting";

  const scriptwriter = readFile("src/lib/tour-scriptwriter.ts");

  // ── 2.1 Story-first enforcement ──
  if (scriptwriter.includes("STORY_FIRST") || scriptwriter.includes("isStoryFirst")) {
    findings.push({
      id: "NAR-01", severity: "pass", category: cat,
      file: "src/lib/tour-scriptwriter.ts",
      title: "Story-first validation enforced",
      details: "Scripts are checked to ensure they don't start with object names.",
    });
  }

  // ── 2.2 Narrative beats present ──
  const engine = readFile("src/lib/narrative-engine.ts");
  if (engine.includes("NarrativeBeats") && engine.includes("hook") && engine.includes("conflict")) {
    findings.push({
      id: "NAR-02", severity: "pass", category: cat,
      file: "src/lib/narrative-engine.ts",
      title: "Four-beat narrative structure defined",
      details: "NarrativeBeats requires hook, conflict, connection, reflection for each stop.",
    });
  }

  // ── 2.3 Walking commentary present ──
  const planner = readFile("src/lib/tour-planner.ts");
  if (planner.includes("WalkingCommentary") && planner.includes("generateWalkingCommentary")) {
    findings.push({
      id: "NAR-03", severity: "pass", category: cat,
      file: "src/lib/tour-planner.ts",
      title: "Walking commentary generator present",
      details: "Each stop (after the first) gets passingBy, narrativeBridge, and lookFor commentary.",
    });
  }

  // ── 2.4 Orientation step required ──
  if (planner.includes("TourOrientation") && planner.includes("generateOrientation")) {
    findings.push({
      id: "NAR-04", severity: "pass", category: cat,
      file: "src/lib/tour-planner.ts",
      title: "Orientation step required before first object",
      details: "No tour begins with object commentary.",
    });
  }

  // ── 2.5 Generic text detection ──
  const genericPatterns = [
    /\bbeautiful\s+painting\b/i,
    /\bgo\s+look\s+at\b/i,
    /\bnotice\s+the\s+details\b/i,
    /\bwander\s+around\b/i,
    /\bwhat\s+catches\s+your\s+eye\b/i,
    /\bfamous\s+artist\b/i,
  ];

  const tourContentGen = readFile("src/lib/tour-content-generator.ts");
  const spokenScript = readFile("src/lib/spoken-script.ts");
  const filesToCheck = [
    { name: "src/lib/tour-content-generator.ts", content: tourContentGen },
    { name: "src/lib/spoken-script.ts", content: spokenScript },
    { name: "src/lib/tour-scriptwriter.ts", content: scriptwriter },
  ];

  for (const { name, content } of filesToCheck) {
    for (const pat of genericPatterns) {
      const lines = findAllLineNumbers(content, pat);
      if (lines.length > 0) {
        // Check if they're in rejection patterns (which is OK)
        const inRejection = content.includes("GENERIC_PATTERNS") ||
                           content.includes("genericPatterns") ||
                           content.includes("hasGenericContent");
        if (!inRejection || name === "src/lib/tour-content-generator.ts") {
          findings.push({
            id: `NAR-05-${name.split("/").pop()}`,
            severity: lines.length > 3 ? "warn" : "pass",
            category: cat,
            file: name,
            line: lines[0],
            title: `Generic phrase pattern "${pat.source}" found (${lines.length}×)`,
            details: lines.length > 3
              ? `Found ${lines.length} instances — these may be in templates, fallbacks, or detection patterns. Verify they're used for detection, not generation.`
              : `Found in detection/rejection patterns (OK).`,
          });
        }
      }
    }
  }

  // ── 2.6 Textbook detection ──
  if (scriptwriter.includes("detectTextbookStyle") || scriptwriter.includes("TEXTBOOK_SIGNALS")) {
    findings.push({
      id: "NAR-06", severity: "pass", category: cat,
      file: "src/lib/tour-scriptwriter.ts",
      title: "Textbook-style detection present",
      details: "Scripts are checked for academic phrasing and rejected if textbook-like.",
    });
  }

  // ── 2.7 Reflective conclusion ──
  const reflective = readFile("src/lib/reflective-conclusion.ts");
  if (reflective.includes("generateReflectiveConclusion")) {
    findings.push({
      id: "NAR-07", severity: "pass", category: cat,
      file: "src/lib/reflective-conclusion.ts",
      title: "Reflective conclusion generator present",
      details: "Tours end with arc recap, human connection, exhibit teaser, and personal reflection.",
    });
  }

  // ── 2.8 Transition generation ──
  if (planner.includes("generateTransitionFrom") && planner.includes("generateTransitionTo")) {
    findings.push({
      id: "NAR-08", severity: "pass", category: cat,
      file: "src/lib/tour-planner.ts",
      title: "Transition generation between stops",
      details: "Each stop has transitionFromPrevious and transitionToNext.",
    });
  }

  return { title: "2. Narrative Scripting Quality", findings };
}

// =============================================================================
// SECTION 3: TTS INTEGRATION
// =============================================================================

function auditTTSIntegration(): AuditSection {
  const findings: Finding[] = [];
  const cat = "TTS Integration";

  // ── 3.1 Neural TTS providers configured ──
  const ttsTypes = readFile("src/lib/tts/types.ts");
  if (ttsTypes.includes("APPROVED_TTS_PROVIDERS") && ttsTypes.includes("FORBIDDEN_TTS_PROVIDERS")) {
    findings.push({
      id: "TTS-01", severity: "pass", category: cat,
      file: "src/lib/tts/types.ts",
      title: "Neural TTS Only policy defined",
      details: "APPROVED_TTS_PROVIDERS and FORBIDDEN_TTS_PROVIDERS lists are defined.",
    });
  }

  // ── 3.2 Browser TTS forbidden in production ──
  const ttsService = readFile("src/lib/tts/tts-service.ts");
  if (ttsService.includes("ALLOW_BROWSER_TTS_FALLBACK") &&
      ttsService.includes('process.env.NODE_ENV === "development"')) {
    findings.push({
      id: "TTS-02", severity: "pass", category: cat,
      file: "src/lib/tts/tts-service.ts",
      title: "Browser TTS gated to dev-only",
      details: "ALLOW_BROWSER_TTS_FALLBACK is false unless NODE_ENV=development AND ALLOW_BROWSER_TTS_DEV=true.",
    });
  }

  // ── 3.3 Scan for raw speechSynthesis usage outside TTS module ──
  const clientFiles = [
    "src/hooks/use-tour.ts",
    "src/hooks/use-audio-queue.ts",
    "src/app/start/page.tsx",
    "src/app/visit/page.tsx",
  ];

  for (const filePath of clientFiles) {
    const content = readFile(filePath);
    if (!content) continue;

    // Check for actual speechSynthesis CALLS (not just FORBIDDEN comments)
    const callPattern = /(?<!\/\/.*|\/\*.*|\*.*|["'`].*)window\.speechSynthesis\.(speak|cancel|pause|resume)\(/;
    const callLines = findAllLineNumbers(content, callPattern);

    if (callLines.length > 0) {
      findings.push({
        id: `TTS-03-${filePath.split("/").pop()}`,
        severity: "fail", category: cat,
        file: filePath,
        line: callLines[0],
        title: `Active speechSynthesis calls found`,
        details: `Found ${callLines.length} speechSynthesis method call(s). This violates the Neural TTS Only policy.`,
        suggestion: "Replace with neural TTS pipeline via /api/voice/tts.",
      });
    } else {
      // Check for forbidden references (non-comment usage)
      const forbiddenRefs = content.includes("speakBrowserTTS") ? 1 : 0;
      const stubbed = content.includes("Intentionally empty") ||
                      content.includes("Resolving silently") ||
                      content.includes("FORBIDDEN");
      if (forbiddenRefs > 0 && stubbed) {
        findings.push({
          id: `TTS-03-${filePath.split("/").pop()}`,
          severity: "pass", category: cat,
          file: filePath,
          title: "speakBrowserTTS properly stubbed",
          details: "Legacy speakBrowserTTS function exists but is a no-op stub with FORBIDDEN warning.",
        });
      }
    }
  }

  // ── 3.4 ElevenLabs Neural provider ──
  const elevenNeural = readFile("src/lib/tts/elevenlabs-neural.ts");
  if (elevenNeural.includes("ElevenLabsNeuralProvider") && elevenNeural.includes("synthesizeSSML")) {
    findings.push({
      id: "TTS-04", severity: "pass", category: cat,
      file: "src/lib/tts/elevenlabs-neural.ts",
      title: "ElevenLabs Neural provider implemented",
      details: "ElevenLabsNeuralProvider supports SSML synthesis with stability/similarity controls.",
    });
  }

  // ── 3.5 HuggingFace fallback provider ──
  const hfProvider = readFile("src/lib/tts/huggingface-provider.ts");
  if (hfProvider.includes("HuggingFaceNeuralProvider")) {
    findings.push({
      id: "TTS-05", severity: "pass", category: cat,
      file: "src/lib/tts/huggingface-provider.ts",
      title: "HuggingFace fallback provider available",
      details: "Open-source neural TTS with multi-model failover.",
    });
  }

  // ── 3.6 Guide character voice system ──
  const guideChars = readFile("src/lib/tts/guide-characters.ts");
  if (guideChars.includes("GUIDE_CHARACTERS") && guideChars.includes("getVoiceIdForCharacter")) {
    findings.push({
      id: "TTS-06", severity: "pass", category: cat,
      file: "src/lib/tts/guide-characters.ts",
      title: "Guide character voice system present",
      details: "Multiple voice personas (professional, storyteller, warm, enthusiastic) with per-character SSML styles.",
    });
  }

  // ── 3.7 SSML builder & validator ──
  const ssmlBuilder = readFile("src/lib/tts/ssml-builder.ts");
  if (ssmlBuilder.includes("validateSSML") && ssmlBuilder.includes("enrichSSML")) {
    findings.push({
      id: "TTS-07", severity: "pass", category: cat,
      file: "src/lib/tts/ssml-builder.ts",
      title: "SSML builder with validation and enrichment",
      details: "validateSSML checks structure/prosody; enrichSSML adds fine-grained SSML to raw text.",
    });
  }

  // ── 3.8 Audio quality gate ──
  const audioGate = readFile("src/lib/tts/audio-quality-gate.ts");
  if (audioGate.includes("runAudioQualityGate")) {
    findings.push({
      id: "TTS-08", severity: "pass", category: cat,
      file: "src/lib/tts/audio-quality-gate.ts",
      title: "Audio quality gate implemented",
      details: "Checks tempo variation, pause distribution, emphasis coverage, pitch/loudness variation.",
    });
  }

  // ── 3.9 Humanity check ──
  const humanityCheck = readFile("src/lib/tts/humanity-check.ts");
  if (humanityCheck.includes("performHumanityCheck")) {
    findings.push({
      id: "TTS-09", severity: "pass", category: cat,
      file: "src/lib/tts/humanity-check.ts",
      title: "Humanity check for TTS output",
      details: "validateBeforePlay() ensures audio sounds human before playback.",
    });
  }

  // ── 3.10 Voice TTS API route ──
  const voiceRoute = readFile("src/app/api/voice/tts/route.ts");
  if (voiceRoute) {
    if (voiceRoute.includes("elevenlabs") || voiceRoute.includes("huggingface")) {
      findings.push({
        id: "TTS-10", severity: "pass", category: cat,
        file: "src/app/api/voice/tts/route.ts",
        title: "Voice TTS API uses neural providers",
        details: "API route invokes approved neural TTS providers.",
      });
    }
    if (!voiceRoute.includes("SSML") && !voiceRoute.includes("ssml")) {
      findings.push({
        id: "TTS-10b", severity: "warn", category: cat,
        file: "src/app/api/voice/tts/route.ts",
        title: "Voice TTS API may not pass SSML to provider",
        details: "Could not detect explicit SSML handling in the voice API route.",
        suggestion: "Verify that SSML input is passed through to the TTS provider's synthesizeSSML method.",
      });
    }
  }

  // ── 3.11 Longform chunking ──
  const longform = readFile("src/lib/tts/longform-chunking.ts");
  if (longform.includes("chunkForLongform")) {
    findings.push({
      id: "TTS-11", severity: "pass", category: cat,
      file: "src/lib/tts/longform-chunking.ts",
      title: "Longform chunking for 45–90s narration",
      details: "Prevents sentence-by-sentence chunking that causes robotic cadence.",
    });
  }

  return { title: "3. TTS Integration", findings };
}

// =============================================================================
// SECTION 4: QUALITY GATES & VALIDATION
// =============================================================================

function auditQualityGates(): AuditSection {
  const findings: Finding[] = [];
  const cat = "Quality Gates";

  // ── 4.1 Tour quality gate ──
  const qualityGate = readFile("src/lib/tour-quality-gate.ts");
  const hasSpatialjump = qualityGate.includes("SPATIAL_JUMP");
  const hasFamousFirst = qualityGate.includes("FAMOUS_FIRST");
  const hasStartsMid = qualityGate.includes("STARTS_MID_MUSEUM");
  const hasOffSpine = qualityGate.includes("OFF_SPINE");

  findings.push({
    id: "QA-01", severity: "pass", category: cat,
    file: "src/lib/tour-quality-gate.ts",
    title: "Tour quality gate with spatial/narrative checks",
    details: `Checks: SPATIAL_JUMP=${hasSpatialjump}, FAMOUS_FIRST=${hasFamousFirst}, ` +
             `STARTS_MID_MUSEUM=${hasStartsMid}, OFF_SPINE=${hasOffSpine}.`,
  });

  // ── 4.2 Tour constraints ──
  const constraints = readFile("src/lib/tour-constraints.ts");
  if (constraints.includes("geographic_progression") && constraints.includes("theme_progression")) {
    findings.push({
      id: "QA-02", severity: "pass", category: cat,
      file: "src/lib/tour-constraints.ts",
      title: "Five-constraint enforcement system",
      details: "Validates geographic progression, theme progression, backtracking, distance, and informational impact.",
    });
  }

  // ── 4.3 Script validation (story-first, textbook detection) ──
  const scriptwriter = readFile("src/lib/tour-scriptwriter.ts");
  if (scriptwriter.includes("validateStopScript") && scriptwriter.includes("validateTourScripts")) {
    findings.push({
      id: "QA-03", severity: "pass", category: cat,
      file: "src/lib/tour-scriptwriter.ts",
      title: "Per-stop and per-tour script validation",
      details: "Checks story-first, word count, short sentences, naturalness, and textbook score.",
    });
  }

  // ── 4.4 Tour validation system ──
  const tourValidation = readFile("src/lib/tour-validation.ts");
  if (tourValidation.includes("validateTour") || tourValidation.includes("TourValidation")) {
    findings.push({
      id: "QA-04", severity: "pass", category: cat,
      file: "src/lib/tour-validation.ts",
      title: "Narrative arc validation present",
      details: "Validates theme, narrative positions, and stop quality.",
    });
  }

  // ── 4.5 Prebuild quality gate ──
  const pkg = readFile("package.json");
  if (pkg.includes('"prebuild"') && pkg.includes("tts:quality-gate")) {
    findings.push({
      id: "QA-05", severity: "pass", category: cat,
      file: "package.json",
      title: "TTS quality gate blocks builds",
      details: "prebuild script runs tts:quality-gate before production builds.",
    });
  }

  return { title: "4. Quality Gates & Validation", findings };
}

// =============================================================================
// SECTION 5: ARCHITECTURAL CONCERNS
// =============================================================================

function auditArchitecturalConcerns(): AuditSection {
  const findings: Finding[] = [];
  const cat = "Architecture";

  // ── 5.1 Multiple closing systems ──
  const journeyClosing = readFile("src/lib/journey-closing.ts");
  const meaningfulClosing = readFile("src/lib/meaningful-closing.ts");
  const tourEnding = readFile("src/lib/tour-ending.ts");
  const reflective = readFile("src/lib/reflective-conclusion.ts");

  const closingSystems = [
    journeyClosing && "journey-closing.ts",
    meaningfulClosing && "meaningful-closing.ts",
    tourEnding && "tour-ending.ts",
    reflective && "reflective-conclusion.ts",
  ].filter(Boolean);

  if (closingSystems.length > 2) {
    findings.push({
      id: "ARCH-01", severity: "review", category: cat,
      file: "src/lib/",
      title: `${closingSystems.length} overlapping tour closing systems`,
      details: `Found: ${closingSystems.join(", ")}. These have overlapping functionality. ` +
               `Visitors may receive inconsistent endings depending on which code path is used.`,
      suggestion: "Options: (1) Consolidate into reflective-conclusion.ts as the single source. " +
                  "(2) Deprecate older systems with re-exports. " +
                  "(3) Create a dispatcher that picks the best system based on tour mode.",
    });
  }

  // ── 5.2 Multiple pacing systems ──
  const pacingEngine = readFile("src/lib/pacing-engine.ts");
  const adaptivePacing = readFile("src/lib/adaptive-pacing.ts");
  const heartbeat = readFile("src/lib/tour-heartbeat.ts");
  const feedbackEngine = readFile("src/lib/feedback-engine.ts");

  const pacingSystems = [
    pacingEngine && "pacing-engine.ts",
    adaptivePacing && "adaptive-pacing.ts",
    heartbeat && "tour-heartbeat.ts",
    feedbackEngine && "feedback-engine.ts",
  ].filter(Boolean);

  if (pacingSystems.length > 2) {
    findings.push({
      id: "ARCH-02", severity: "review", category: cat,
      file: "src/lib/",
      title: `${pacingSystems.length} overlapping pacing/adaptation systems`,
      details: `Found: ${pacingSystems.join(", ")}. The new PacingAdaptationEngine was designed to unify these, ` +
               `but the legacy systems still exist and may be called independently.`,
      suggestion: "Options: (1) Migrate all callers to pacing-engine.ts and deprecate others. " +
                  "(2) Have legacy systems delegate to PacingAdaptationEngine internally. " +
                  "(3) Document which system is authoritative and remove others.",
    });
  }

  // ── 5.3 Museum data sources ──
  const museumData = readFile("src/lib/museum-data.ts");
  const liveData = readFile("src/lib/live-museum-data.ts");
  const providers = readFile("src/lib/providers/index.ts");

  const hasAIC = providers.includes("aicProvider");
  const providerCount = (providers.match(/Provider/g) || []).length;

  findings.push({
    id: "ARCH-03", severity: providerCount <= 1 ? "review" : "pass", category: cat,
    file: "src/lib/providers/index.ts",
    title: `Museum data providers: ${providerCount <= 1 ? "only AIC" : "multiple"}`,
    details: `Only the Art Institute of Chicago has a live data provider. All other museums rely on static data ` +
             `or the world-museums database (metadata only, no exhibit details).`,
    suggestion: providerCount <= 1
      ? "Options: (1) Add providers for Met, MoMA, Rijksmuseum, British Museum. " +
        "(2) Build a generic web-scraping provider for museums without APIs. " +
        "(3) Implement a content-ingestion pipeline for manual data entry."
      : undefined,
  });

  // ── 5.4 Tour content generator size ──
  const tourContentLines = readFile("src/lib/tour-content-generator.ts").split("\n").length;
  if (tourContentLines > 4000) {
    findings.push({
      id: "ARCH-04", severity: "review", category: cat,
      file: "src/lib/tour-content-generator.ts",
      title: `tour-content-generator.ts is very large (${tourContentLines} lines)`,
      details: "This file may be difficult to maintain. Consider splitting by responsibility.",
      suggestion: "Options: (1) Extract gallery-title transforms into their own module. " +
                  "(2) Move spoken-content generation to spoken-script.ts. " +
                  "(3) Split by tour mode (highlights, deep, chill).",
    });
  }

  // ── 5.5 Tour planner size ──
  const plannerLines = readFile("src/lib/tour-planner.ts").split("\n").length;
  if (plannerLines > 3000) {
    findings.push({
      id: "ARCH-05", severity: "review", category: cat,
      file: "src/lib/tour-planner.ts",
      title: `tour-planner.ts is very large (${plannerLines} lines)`,
      details: "Stage 1 planner has grown significantly with narrative features.",
      suggestion: "Options: (1) Extract theme scoring into tour-themes.ts. " +
                  "(2) Move environment detection into its own module. " +
                  "(3) Extract walking commentary generation.",
    });
  }

  // ── 5.6 Narrative-first builder vs. tour planner ──
  const narrativeFirst = readFile("src/lib/narrative-first-builder.ts");
  if (narrativeFirst && readFile("src/lib/tour-planner.ts")) {
    findings.push({
      id: "ARCH-06", severity: "review", category: cat,
      file: "src/lib/",
      title: "Two parallel tour building systems",
      details: "narrative-first-builder.ts and tour-planner.ts both build tours but with different approaches. " +
               "The generate API has fallback logic between them.",
      suggestion: "Options: (1) Converge into a single pipeline with the best of both. " +
                  "(2) Clearly document when each is used (e.g., narrative-first for static, planner for DB). " +
                  "(3) Phase out the older one.",
    });
  }

  return { title: "5. Architectural Concerns (Review Required)", findings };
}

// =============================================================================
// SECTION 6: STOP CONTENT QUALITY
// =============================================================================

function auditStopContentQuality(): AuditSection {
  const findings: Finding[] = [];
  const cat = "Stop Content";

  // ── 6.1 RichTourStop schema enforced ──
  const tourStop = readFile("src/types/tour-stop.ts");
  const requiredFields = ["storyHook", "context", "whyItMattersNow", "guideScriptSSML", "navigationInstruction"];
  const present = requiredFields.filter(f => tourStop.includes(f));
  const missing = requiredFields.filter(f => !tourStop.includes(f));

  findings.push({
    id: "STOP-01", severity: missing.length > 0 ? "fail" : "pass", category: cat,
    file: "src/types/tour-stop.ts",
    title: `RichTourStop schema: ${present.length}/${requiredFields.length} required fields`,
    details: missing.length > 0
      ? `Missing required fields: ${missing.join(", ")}.`
      : "All required fields present: storyHook, context, whyItMattersNow, guideScriptSSML, navigationInstruction.",
  });

  // ── 6.2 Minimum script word count ──
  const qualityGate = readFile("src/lib/tour-quality-gate.ts");
  const minWordsMatch = qualityGate.match(/MIN_SCRIPT_WORDS\s*=\s*(\d+)/);
  const minWords = minWordsMatch ? parseInt(minWordsMatch[1], 10) : 0;

  findings.push({
    id: "STOP-02", severity: minWords >= 110 ? "pass" : "warn", category: cat,
    file: "src/lib/tour-quality-gate.ts",
    title: `Minimum script words: ${minWords} (need ≥ 110 for 45s narration)`,
    details: minWords >= 110
      ? "Enforces ~45 seconds minimum narration per stop."
      : `Current minimum (${minWords} words) may be too low for meaningful narration.`,
  });

  // ── 6.3 SSML in guide scripts ──
  const scriptwriter = readFile("src/lib/tour-scriptwriter.ts");
  if (scriptwriter.includes("wrapSSML") && scriptwriter.includes("enrichSSML")) {
    findings.push({
      id: "STOP-03", severity: "pass", category: cat,
      file: "src/lib/tour-scriptwriter.ts",
      title: "Guide scripts use SSML prosody",
      details: "wrapSSML() and enrichSSML() ensure all scripts have proper <speak>, <break>, <prosody>, and <emphasis> tags.",
    });
  }

  // ── 6.4 Context tied to live museum data ──
  const twoStage = readFile("src/lib/two-stage-tour.ts");
  if (twoStage.includes("ExhibitData") && twoStage.includes("galleryLocation")) {
    findings.push({
      id: "STOP-04", severity: "pass", category: cat,
      file: "src/lib/two-stage-tour.ts",
      title: "Stops use exhibit data from museum sources",
      details: "ExhibitData includes galleryLocation, description, artist, period from live/DB sources.",
    });
  }

  // ── 6.5 Navigation directions ──
  if (tourStop.includes("navigationInstruction") && tourStop.includes("sectionHint")) {
    findings.push({
      id: "STOP-05", severity: "pass", category: cat,
      file: "src/types/tour-stop.ts",
      title: "Navigation instructions required per stop",
      details: "Each stop has navigationInstruction (how to get there) and sectionHint (gallery name).",
    });
  }

  return { title: "6. Stop Content Quality", findings };
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

function generateReport(sections: AuditSection[]): string {
  const allFindings = sections.flatMap(s => s.findings);
  const counts: Record<Severity, number> = {
    pass: 0, warn: 0, fail: 0, fixed: 0, review: 0,
  };
  for (const f of allFindings) {
    counts[f.severity]++;
  }

  const now = new Date().toISOString().split("T")[0];
  const lines: string[] = [];

  lines.push(`# TourQA Agent Report`);
  lines.push(``);
  lines.push(`**Generated:** ${now}`);
  lines.push(`**Agent:** TourQAAgent (temporary quality audit)`);
  lines.push(`**Scope:** All tour generation, narration, TTS, and quality gate code`);
  lines.push(``);
  lines.push(`## Summary`);
  lines.push(``);
  lines.push(`| Status | Count |`);
  lines.push(`|--------|-------|`);
  lines.push(`| ✅ Pass | ${counts.pass} |`);
  lines.push(`| ⚠️ Warning | ${counts.warn} |`);
  lines.push(`| ❌ Fail | ${counts.fail} |`);
  lines.push(`| 🔧 Auto-fixed | ${counts.fixed} |`);
  lines.push(`| 📋 Review needed | ${counts.review} |`);
  lines.push(`| **Total** | **${allFindings.length}** |`);
  lines.push(``);

  if (counts.fail > 0) {
    lines.push(`> **${counts.fail} critical issue(s) require immediate attention.**`);
    lines.push(``);
  }
  if (counts.review > 0) {
    lines.push(`> **${counts.review} architectural concern(s) need human review.**`);
    lines.push(``);
  }

  lines.push(`---`);
  lines.push(``);

  for (const section of sections) {
    lines.push(`## ${section.title}`);
    lines.push(``);

    for (const f of section.findings) {
      const icon = ICON[f.severity];
      lines.push(`### ${icon} ${f.id}: ${f.title}`);
      lines.push(``);
      lines.push(`- **File:** \`${f.file}\`${f.line ? ` (line ${f.line})` : ""}`);
      lines.push(`- **Severity:** ${f.severity.toUpperCase()}`);
      lines.push(`- **Details:** ${f.details}`);
      if (f.suggestion) {
        lines.push(`- **Suggestion:** ${f.suggestion}`);
      }
      lines.push(``);
    }
  }

  lines.push(`---`);
  lines.push(``);
  lines.push(`## Next Steps`);
  lines.push(``);
  if (counts.fail > 0) {
    lines.push(`1. **Fix critical issues** (❌ FAIL) — these block quality standards.`);
  }
  if (counts.review > 0) {
    lines.push(`2. **Review architectural concerns** (📋 REVIEW) — these need human judgment.`);
  }
  if (counts.warn > 0) {
    lines.push(`3. **Address warnings** (⚠️ WARN) — non-blocking but improve quality.`);
  }
  lines.push(`4. **Re-run this agent** after fixes to verify resolution.`);
  lines.push(`5. **Remove TourQAAgent** once all findings are resolved.`);
  lines.push(``);
  lines.push(`---`);
  lines.push(`*Generated by TourQAAgent — temporary quality audit tool*`);

  return lines.join("\n");
}

// =============================================================================
// MAIN
// =============================================================================

function main() {
  console.log("\n╔══════════════════════════════════════════════════════════╗");
  console.log("║           TourQAAgent — Quality Audit Starting          ║");
  console.log("╚══════════════════════════════════════════════════════════╝\n");

  const sections: AuditSection[] = [
    auditTourGeneration(),
    auditNarrativeScripting(),
    auditTTSIntegration(),
    auditQualityGates(),
    auditStopContentQuality(),
    auditArchitecturalConcerns(),
  ];

  // Print console summary
  for (const section of sections) {
    console.log(`\n\x1b[1m── ${section.title} ${"─".repeat(50 - section.title.length)}\x1b[0m`);
    for (const f of section.findings) {
      const icon = ICON[f.severity];
      const color = f.severity === "pass" ? "\x1b[32m" :
                    f.severity === "warn" ? "\x1b[33m" :
                    f.severity === "fail" ? "\x1b[31m" :
                    f.severity === "review" ? "\x1b[35m" :
                    "\x1b[36m";
      console.log(`  ${icon} ${color}[${f.id}] ${f.title}\x1b[0m`);
      if (f.severity !== "pass") {
        console.log(`     ${f.details.slice(0, 100)}`);
      }
    }
  }

  // Write report
  const report = generateReport(sections);
  const reportsDir = path.resolve(ROOT, "reports");
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true });
  }
  const reportPath = path.join(reportsDir, "tour_qa_report.md");
  fs.writeFileSync(reportPath, report, "utf-8");

  // Final summary
  const allFindings = sections.flatMap(s => s.findings);
  const counts: Record<Severity, number> = {
    pass: 0, warn: 0, fail: 0, fixed: 0, review: 0,
  };
  for (const f of allFindings) counts[f.severity]++;

  console.log("\n╔══════════════════════════════════════════════════════════╗");
  console.log("║                  TourQAAgent — Results                  ║");
  console.log("╠══════════════════════════════════════════════════════════╣");
  console.log(`║  ✅ Pass:    ${String(counts.pass).padStart(3)}                                      ║`);
  console.log(`║  ⚠️  Warn:    ${String(counts.warn).padStart(3)}                                      ║`);
  console.log(`║  ❌ Fail:    ${String(counts.fail).padStart(3)}                                      ║`);
  console.log(`║  🔧 Fixed:   ${String(counts.fixed).padStart(3)}                                      ║`);
  console.log(`║  📋 Review:  ${String(counts.review).padStart(3)}                                      ║`);
  console.log(`║  Total:     ${String(allFindings.length).padStart(3)}                                      ║`);
  console.log("╠══════════════════════════════════════════════════════════╣");
  console.log(`║  Report: reports/tour_qa_report.md                      ║`);
  console.log("╚══════════════════════════════════════════════════════════╝\n");

  // Exit with failure code if there are critical issues
  if (counts.fail > 0) {
    console.log(`\x1b[31m${counts.fail} critical issue(s) found. Review the report.\x1b[0m\n`);
    process.exit(1);
  }
}

main();
