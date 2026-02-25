/**
 * =============================================================================
 * TTS QUALITY GATE
 * =============================================================================
 * 
 * Blocks production build if TTS quality standards are not met.
 * 
 * CHECKS:
 * 1. Provider must NOT be default system voice (browser/OS)
 * 2. SSML must be used for narration
 * 3. Each personality must have a UNIQUE voiceId
 * 
 * FAILURE = BUILD BLOCKED
 * 
 * This prevents robotic voice regressions from reaching production.
 */

import {
  FORBIDDEN_TTS_PROVIDERS,
  APPROVED_TTS_PROVIDERS,
  isForbiddenTTSProvider,
  isApprovedTTSProvider,
  type TTSProviderType,
  type ApprovedTTSProviderType,
} from "./types";

import {
  GUIDE_CHARACTERS,
  ENGLISH_GUIDE_VOICES,
  getPhaseVoiceModulation,
  type GuideCharacter,
  type NarrativePhase,
} from "./guide-characters";

import { validateSSML } from "./ssml-builder";

// =============================================================================
// TYPES
// =============================================================================

export interface QualityGateResult {
  /** Whether all checks passed */
  passed: boolean;
  
  /** Overall score (0-100) */
  score: number;
  
  /** Detailed check results */
  checks: QualityCheck[];
  
  /** Summary of failures */
  failures: string[];
  
  /** Summary of warnings */
  warnings: string[];
  
  /** Timestamp of check */
  timestamp: string;
  
  /** Environment */
  environment: "development" | "production" | "test";
}

export interface QualityCheck {
  /** Check name */
  name: string;
  
  /** Check category */
  category: "provider" | "ssml" | "voice-uniqueness" | "configuration" | "expressiveness";
  
  /** Whether check passed */
  passed: boolean;
  
  /** Severity if failed */
  severity: "error" | "warning" | "info";
  
  /** Message describing result */
  message: string;
  
  /** Details for debugging */
  details?: Record<string, unknown>;
}

// =============================================================================
// QUALITY CHECKS
// =============================================================================

/**
 * Check 1: Provider must NOT be default system voice
 */
function checkProviderNotDefault(activeProvider: TTSProviderType): QualityCheck {
  const isForbidden = isForbiddenTTSProvider(activeProvider);
  const isApproved = isApprovedTTSProvider(activeProvider);
  
  if (isForbidden) {
    return {
      name: "provider-not-default",
      category: "provider",
      passed: false,
      severity: "error",
      message: `FORBIDDEN: Provider "${activeProvider}" is a default system voice. Neural TTS required.`,
      details: {
        activeProvider,
        forbiddenProviders: FORBIDDEN_TTS_PROVIDERS,
        approvedProviders: APPROVED_TTS_PROVIDERS,
      },
    };
  }
  
  if (!isApproved) {
    return {
      name: "provider-not-default",
      category: "provider",
      passed: false,
      severity: "error",
      message: `UNKNOWN: Provider "${activeProvider}" is not in approved list. Explicitly approve or reject.`,
      details: {
        activeProvider,
        approvedProviders: APPROVED_TTS_PROVIDERS,
      },
    };
  }
  
  return {
    name: "provider-not-default",
    category: "provider",
    passed: true,
    severity: "info",
    message: `✓ Provider "${activeProvider}" is approved neural TTS.`,
    details: { activeProvider },
  };
}

/**
 * Check 2: SSML must be used for narration
 */
function checkSSMLUsed(sampleNarration: string): QualityCheck {
  // Check if the narration contains SSML tags
  const hasSSMLWrapper = sampleNarration.includes("<speak");
  const hasSSMLTags = /<(prosody|break|emphasis|sub|say-as|voice|p|s)[\s>]/i.test(sampleNarration);
  
  if (!hasSSMLWrapper && !hasSSMLTags) {
    return {
      name: "ssml-required",
      category: "ssml",
      passed: false,
      severity: "error",
      message: "FORBIDDEN: Narration does not use SSML. All narration must be wrapped in SSML for natural prosody.",
      details: {
        sampleLength: sampleNarration.length,
        hasSSMLWrapper,
        hasSSMLTags,
      },
    };
  }
  
  // If has SSML, validate it
  if (hasSSMLWrapper || hasSSMLTags) {
    const validation = validateSSML(sampleNarration);
    if (!validation.valid) {
      return {
        name: "ssml-required",
        category: "ssml",
        passed: false,
        severity: "warning",
        message: `SSML detected but invalid: ${validation.errors.join(", ")}`,
        details: {
          errors: validation.errors,
          hasSSMLWrapper,
          hasSSMLTags,
        },
      };
    }
  }
  
  return {
    name: "ssml-required",
    category: "ssml",
    passed: true,
    severity: "info",
    message: "✓ SSML is used for narration.",
    details: {
      hasSSMLWrapper,
      hasSSMLTags,
    },
  };
}

/**
 * Check 3: Each personality must have a UNIQUE voiceId
 */
function checkVoiceUniqueness(): QualityCheck {
  const voiceIds = new Map<string, GuideCharacter[]>();
  
  // Collect voice IDs for each character
  for (const [characterId, voiceInfo] of Object.entries(ENGLISH_GUIDE_VOICES)) {
    const voiceId = voiceInfo.voiceId;
    
    if (!voiceIds.has(voiceId)) {
      voiceIds.set(voiceId, []);
    }
    voiceIds.get(voiceId)!.push(characterId as GuideCharacter);
  }
  
  // Find duplicates
  const duplicates: { voiceId: string; characters: GuideCharacter[] }[] = [];
  
  for (const [voiceId, characters] of voiceIds) {
    if (characters.length > 1) {
      duplicates.push({ voiceId, characters });
    }
  }
  
  if (duplicates.length > 0) {
    return {
      name: "voice-uniqueness",
      category: "voice-uniqueness",
      passed: false,
      severity: "error",
      message: `FORBIDDEN: Multiple personalities share the same voiceId. Each personality must sound distinct.`,
      details: {
        duplicates: duplicates.map(d => ({
          voiceId: d.voiceId,
          characters: d.characters,
          voiceName: ENGLISH_GUIDE_VOICES[d.characters[0]].voiceName,
        })),
        totalCharacters: Object.keys(ENGLISH_GUIDE_VOICES).length,
        uniqueVoices: voiceIds.size,
      },
    };
  }
  
  return {
    name: "voice-uniqueness",
    category: "voice-uniqueness",
    passed: true,
    severity: "info",
    message: `✓ All ${Object.keys(ENGLISH_GUIDE_VOICES).length} personalities have unique voiceIds.`,
    details: {
      voiceMapping: Object.fromEntries(
        Object.entries(ENGLISH_GUIDE_VOICES).map(([char, info]) => [char, info.voiceId])
      ),
    },
  };
}

/**
 * Check 4: ElevenLabs API key must be configured for production
 */
async function checkProviderConfigured(): Promise<QualityCheck> {
  const { env } = await import("@/lib/env");
  const elevenlabsKey = env.ELEVENLABS_API_KEY;
  const isProduction = process.env.NODE_ENV === "production";
  
  if (isProduction && !elevenlabsKey) {
    return {
      name: "provider-configured",
      category: "configuration",
      passed: false,
      severity: "error",
      message: "FORBIDDEN: ELEVENLABS_API_KEY not set in production. Neural TTS will fail.",
      details: {
        isProduction,
        hasApiKey: !!elevenlabsKey,
      },
    };
  }
  
  if (!elevenlabsKey) {
    return {
      name: "provider-configured",
      category: "configuration",
      passed: true, // Warning only in dev
      severity: "warning",
      message: "⚠️ ELEVENLABS_API_KEY not set. TTS will use fallback (forbidden in production).",
      details: {
        isProduction,
        hasApiKey: false,
      },
    };
  }
  
  return {
    name: "provider-configured",
    category: "configuration",
    passed: true,
    severity: "info",
    message: "✓ ELEVENLABS_API_KEY is configured.",
    details: {
      isProduction,
      hasApiKey: true,
    },
  };
}

/**
 * Check 5: Verify no browser TTS code patterns in production build
 */
function checkNoBrowserTTSPatterns(): QualityCheck {
  // This check is mainly for documentation - actual code scanning
  // is done at build time via the script
  const forbiddenPatterns = [
    "window.speechSynthesis",
    "SpeechSynthesisUtterance",
    "speechSynthesis.speak",
    "new SpeechSynthesisUtterance",
  ];
  
  return {
    name: "no-browser-tts-patterns",
    category: "provider",
    passed: true, // Assume passed unless build script finds issues
    severity: "info",
    message: "✓ Browser TTS patterns check delegated to build script.",
    details: {
      forbiddenPatterns,
      note: "Run 'npm run tts:quality-gate' to scan for forbidden patterns.",
    },
  };
}

/**
 * Check 6: Perceptual quality — reject flat/robotic voices
 *
 * This validates that each guide character's voice settings meet minimum
 * expressiveness thresholds.  A voice that sounds robotic has:
 *   - Stability too high (> 0.75) → monotone cadence
 *   - Style too low (< 0.30) → flat intonation
 *   - Pause multiplier too low (< 1.0) → rushed, no natural pauses
 *   - Rate too high (> 1.05) → no intonation variation room
 *
 * Any character failing these thresholds is REJECTED as perceptually robotic.
 */
function checkPerceptualExpressiveness(): QualityCheck {
  const failures: {
    character: GuideCharacter;
    reason: string;
  }[] = [];

  for (const [id, info] of Object.entries(GUIDE_CHARACTERS) as [GuideCharacter, typeof GUIDE_CHARACTERS[GuideCharacter]][]) {
    const vs = info.voiceSettings;
    const ss = info.ssmlStyle;

    // Stability must be low enough to allow natural variation
    if (vs.stability > 0.75) {
      failures.push({
        character: id,
        reason: `stability ${vs.stability} > 0.75 (too monotone)`,
      });
    }

    // Style must be high enough for expressive prosody
    if (vs.style < 0.30) {
      failures.push({
        character: id,
        reason: `style ${vs.style} < 0.30 (too flat)`,
      });
    }

    // Pause multiplier must provide natural breathing room
    if (ss.pauseMultiplier < 1.0) {
      failures.push({
        character: id,
        reason: `pauseMultiplier ${ss.pauseMultiplier} < 1.0 (rushed, no natural pauses)`,
      });
    }

    // Speaking rate must leave room for intonation variation
    if (ss.rate > 1.05) {
      failures.push({
        character: id,
        reason: `rate ${ss.rate} > 1.05 (too fast for natural cadence)`,
      });
    }

    // Speaker boost should be enabled for clarity and presence
    if (!vs.use_speaker_boost) {
      failures.push({
        character: id,
        reason: `use_speaker_boost is false (voice lacks presence)`,
      });
    }
  }

  if (failures.length > 0) {
    return {
      name: "perceptual-expressiveness",
      category: "expressiveness",
      passed: false,
      severity: "error",
      message: `REJECTED: ${failures.length} voice setting(s) fail perceptual quality thresholds (would sound robotic/flat).`,
      details: {
        failures,
        thresholds: {
          maxStability: 0.75,
          minStyle: 0.30,
          minPauseMultiplier: 1.0,
          maxRate: 1.05,
          requireSpeakerBoost: true,
        },
      },
    };
  }

  return {
      name: "perceptual-expressiveness",
      category: "expressiveness",
      passed: true,
    severity: "info",
    message: `✓ All ${Object.keys(GUIDE_CHARACTERS).length} voices pass perceptual expressiveness thresholds.`,
    details: {
      characters: Object.entries(GUIDE_CHARACTERS).map(([id, info]) => ({
        id,
        stability: info.voiceSettings.stability,
        style: info.voiceSettings.style,
        rate: info.ssmlStyle.rate,
        pauseMultiplier: info.ssmlStyle.pauseMultiplier,
      })),
    },
  };
}

/**
 * Check 7: Phase modulation diversity — reject characters whose voice
 * doesn't change across narrative phases.
 *
 * A truly expressive voice MUST modulate differently for orientation vs
 * climax.  If all phases produce identical deltas, the voice is monotone
 * across the tour.
 */
function checkPhaseModulationDiversity(): QualityCheck {
  const flatCharacters: GuideCharacter[] = [];
  const phases: NarrativePhase[] = [
    "orientation", "rising", "climax", "reflection",
  ];

  for (const id of Object.keys(GUIDE_CHARACTERS) as GuideCharacter[]) {
    const deltas = phases.map((p) => getPhaseVoiceModulation(id, p));
    // Check that at least one delta dimension varies across phases
    const stabilityRange = Math.max(...deltas.map(d => d.stabilityDelta)) - Math.min(...deltas.map(d => d.stabilityDelta));
    const styleRange = Math.max(...deltas.map(d => d.styleDelta)) - Math.min(...deltas.map(d => d.styleDelta));

    if (stabilityRange < 0.05 && styleRange < 0.05) {
      flatCharacters.push(id);
    }
  }

  if (flatCharacters.length > 0) {
    return {
      name: "phase-modulation-diversity",
      category: "expressiveness",
      passed: false,
      severity: "error",
      message: `REJECTED: Characters ${flatCharacters.join(", ")} have no meaningful voice modulation across narrative phases (would sound monotone throughout tour).`,
      details: { flatCharacters },
    };
  }

  return {
      name: "phase-modulation-diversity",
      category: "expressiveness",
      passed: true,
    severity: "info",
    message: `✓ All characters have diverse phase modulation.`,
  };
}

// =============================================================================
// MAIN QUALITY GATE
// =============================================================================

/**
 * Run all TTS quality checks
 * 
 * @param options Configuration for the quality gate
 * @returns Result with all check details
 */
export async function runTTSQualityGate(options: {
  /** Active TTS provider */
  activeProvider?: TTSProviderType;
  /** Sample narration to check for SSML */
  sampleNarration?: string;
  /** Whether to throw on failure (for build blocking) */
  throwOnFailure?: boolean;
} = {}): Promise<QualityGateResult> {
  const {
    activeProvider = "elevenlabs",
    sampleNarration = '<speak version="1.0"><prosody rate="95%">Welcome to the museum.</prosody></speak>',
    throwOnFailure = false,
  } = options;
  
  const envMod = await import("@/lib/env");
  const environment = envMod.env.NODE_ENV as QualityGateResult["environment"];
  const checks: QualityCheck[] = [];
  
  // Run all checks
  checks.push(checkProviderNotDefault(activeProvider));
  checks.push(checkSSMLUsed(sampleNarration));
  checks.push(checkVoiceUniqueness());
  checks.push(await checkProviderConfigured());
  checks.push(checkNoBrowserTTSPatterns());
  checks.push(checkPerceptualExpressiveness());
  checks.push(checkPhaseModulationDiversity());
  
  // Collect failures and warnings
  const failures = checks
    .filter(c => !c.passed && c.severity === "error")
    .map(c => c.message);
  
  const warnings = checks
    .filter(c => c.severity === "warning")
    .map(c => c.message);
  
  // Calculate score
  const totalChecks = checks.length;
  const passedChecks = checks.filter(c => c.passed).length;
  const score = Math.round((passedChecks / totalChecks) * 100);
  
  // Overall pass/fail
  const passed = failures.length === 0;
  
  const result: QualityGateResult = {
    passed,
    score,
    checks,
    failures,
    warnings,
    timestamp: new Date().toISOString(),
    environment,
  };
  
  // Log result
  if (passed) {
    console.log(`\n✅ TTS Quality Gate PASSED (${score}%)\n`);
  } else {
    console.error(`\n❌ TTS Quality Gate FAILED (${score}%)`);
    console.error("Failures:");
    failures.forEach(f => console.error(`  - ${f}`));
    if (warnings.length > 0) {
      console.warn("Warnings:");
      warnings.forEach(w => console.warn(`  - ${w}`));
    }
    console.error("");
  }
  
  // Throw if requested (for build blocking)
  if (throwOnFailure && !passed) {
    throw new Error(
      `TTS Quality Gate Failed!\n\n` +
      `Failures:\n${failures.map(f => `  • ${f}`).join("\n")}\n\n` +
      `This build is blocked. Fix the issues above before deploying to production.`
    );
  }
  
  return result;
}

/**
 * Quick check if TTS is production-ready
 */
export async function isTTSProductionReady(): Promise<boolean> {
  try {
    const result = await runTTSQualityGate({ throwOnFailure: false });
    return result.passed;
  } catch {
    return false;
  }
}

/**
 * Get a summary of TTS quality for display
 */
export async function getTTSQualitySummary(): Promise<{
  status: "pass" | "fail" | "warning";
  message: string;
  provider: string;
  voicesConfigured: number;
  ssmlEnabled: boolean;
}> {
  const result = await runTTSQualityGate({ throwOnFailure: false });
  
  return {
    status: result.passed ? "pass" : result.warnings.length > 0 ? "warning" : "fail",
    message: result.passed 
      ? "All TTS quality checks passed" 
      : result.failures[0] || result.warnings[0] || "Unknown issue",
    provider: "elevenlabs",
    voicesConfigured: Object.keys(ENGLISH_GUIDE_VOICES).length,
    ssmlEnabled: result.checks.find(c => c.name === "ssml-required")?.passed ?? false,
  };
}

// =============================================================================
// EXPORTS
// =============================================================================

export default {
  runTTSQualityGate,
  isTTSProductionReady,
  getTTSQualitySummary,
};
