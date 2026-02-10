/**
 * Voice Comparison API
 * Internal developer tool for comparing and selecting voices
 * 
 * POST /api/voice/compare - Generate comparison samples
 * POST /api/voice/compare/lock - Lock a voice as default
 * GET /api/voice/compare/locked - Get all locked voice preferences
 */

import { NextRequest, NextResponse } from "next/server";
import {
  generateVoiceComparison,
  lockVoiceAsDefault,
  getAllLockedVoices,
  getLockedVoice,
  unlockVoice,
  createVoiceEvaluation,
  rankVoiceEvaluations,
  generateComparisonReport,
  validateVoiceComparisonSetup,
  calculateVoiceSimilarity,
  COMPARISON_SAMPLES,
  type VoiceComparisonRequest,
  type VoiceComparisonResult,
  type LockedVoicePreference,
  type VoiceEvaluationCriteria,
  type VoiceEvaluationResult,
} from "@/lib/voice-comparison";
import { elevenlabsProvider } from "@/lib/tts/elevenlabs-provider";
import type { Language } from "@/lib/i18n/languages";
import type { VoicePersonality, VoiceGender } from "@/lib/tts/types";
import type { GuideCharacter } from "@/lib/tts/guide-characters";

// ============================================================================
// TYPES
// ============================================================================

interface CompareRequest {
  /** Custom text to compare (optional, uses sample if not provided) */
  text?: string;
  /** Sample type to use if no custom text */
  sampleType?: "hook" | "story" | "transition" | "reflection";
  /** Language for comparison */
  language: Language;
  /** Specific voice IDs to compare (optional) */
  voiceIds?: string[];
  /** Guide characters to compare (English only) */
  guideCharacters?: GuideCharacter[];
  /** Whether to check for similar voices */
  checkSimilarity?: boolean;
}

interface LockRequest {
  /** Voice ID to lock */
  voiceId: string;
  /** Voice name */
  voiceName: string;
  /** Language */
  language: Language;
  /** Personality */
  personality: VoicePersonality;
  /** Gender */
  gender: VoiceGender;
  /** Guide character (optional) */
  guideCharacter?: GuideCharacter;
  /** Developer who locked it */
  lockedBy: string;
  /** Notes about the choice */
  notes?: string;
}

interface EvaluateRequest {
  /** Voice evaluations */
  evaluations: {
    voiceId: string;
    voiceName: string;
    guideCharacter?: GuideCharacter;
    scores: VoiceEvaluationCriteria;
    notes?: string;
  }[];
}

interface UnlockRequest {
  language: Language;
  personality: VoicePersonality;
  gender: VoiceGender;
}

interface CompareResponse {
  success: boolean;
  result?: VoiceComparisonResult;
  report?: string;
  error?: string;
}

interface LockResponse {
  success: boolean;
  preference?: LockedVoicePreference;
  error?: string;
}

interface LockedResponse {
  success: boolean;
  preferences: LockedVoicePreference[];
}

interface EvaluateResponse {
  success: boolean;
  evaluations?: VoiceEvaluationResult[];
  recommendedVoiceId?: string;
  report?: string;
  error?: string;
}

// ============================================================================
// POST /api/voice/compare
// Generate voice comparison samples
// ============================================================================

export async function POST(request: NextRequest): Promise<NextResponse<CompareResponse | LockResponse | EvaluateResponse>> {
  // ── SECURITY: Dev-only endpoint — disabled in production ──
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, error: "Not available in production" },
      { status: 403 },
    );
  }

  try {
    const url = new URL(request.url);
    const action = url.searchParams.get("action");
    
    // Handle different actions
    switch (action) {
      case "lock":
        return handleLock(request);
      case "unlock":
        return handleUnlock(request);
      case "evaluate":
        return handleEvaluate(request);
      default:
        return handleCompare(request);
    }
  } catch (error) {
    console.error("[/api/voice/compare] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to process request",
      },
      { status: 500 }
    );
  }
}

/**
 * Handle voice comparison request
 */
async function handleCompare(request: NextRequest): Promise<NextResponse<CompareResponse>> {
  const body: CompareRequest = await request.json();
  const { language, voiceIds, guideCharacters, checkSimilarity = true, sampleType = "hook" } = body;
  
  // Determine text to use
  let text = body.text;
  if (!text) {
    const samples = COMPARISON_SAMPLES[language] || COMPARISON_SAMPLES.en;
    text = samples[sampleType] || samples.hook;
  }
  
  // Validate setup
  let voicesToValidate = elevenlabsProvider.getVoices(language);
  if (voiceIds && voiceIds.length > 0) {
    voicesToValidate = voicesToValidate.filter(v => voiceIds.includes(v.id));
  }
  
  const validation = validateVoiceComparisonSetup(voicesToValidate, language);
  if (!validation.isValid) {
    return NextResponse.json({
      success: false,
      error: validation.errors.join("; "),
    });
  }
  
  // Log warnings
  for (const warning of validation.warnings) {
    console.warn(`[VoiceCompare] ${warning}`);
  }
  
  // Generate comparison
  const comparisonRequest: VoiceComparisonRequest = {
    text,
    language,
    voiceIds,
    guideCharacters,
    checkSimilarity,
  };
  
  const result = await generateVoiceComparison(comparisonRequest);
  
  if (!result.success) {
    return NextResponse.json({
      success: false,
      error: result.error || "Failed to generate voice comparison",
    });
  }
  
  // Generate report
  const report = generateComparisonReport(result);
  
  return NextResponse.json({
    success: true,
    result,
    report,
  });
}

/**
 * Handle voice lock request
 */
async function handleLock(request: NextRequest): Promise<NextResponse<LockResponse>> {
  const body: LockRequest = await request.json();
  const { voiceId, voiceName, language, personality, gender, guideCharacter, lockedBy, notes } = body;
  
  if (!voiceId || !voiceName || !language || !personality || !gender || !lockedBy) {
    return NextResponse.json({
      success: false,
      error: "Missing required fields: voiceId, voiceName, language, personality, gender, lockedBy",
    }, { status: 400 });
  }
  
  // Verify voice exists
  const voices = elevenlabsProvider.getAllVoices();
  const voice = voices.find(v => v.id === voiceId);
  if (!voice) {
    return NextResponse.json({
      success: false,
      error: `Voice not found: ${voiceId}`,
    }, { status: 404 });
  }
  
  // Lock the voice
  const preference = lockVoiceAsDefault({
    language,
    personality,
    gender,
    voiceId,
    voiceName,
    guideCharacter,
    lockedBy,
    notes,
  });
  
  return NextResponse.json({
    success: true,
    preference,
  });
}

/**
 * Handle voice unlock request
 */
async function handleUnlock(request: NextRequest): Promise<NextResponse<LockResponse>> {
  const body: UnlockRequest = await request.json();
  const { language, personality, gender } = body;
  
  if (!language || !personality || !gender) {
    return NextResponse.json({
      success: false,
      error: "Missing required fields: language, personality, gender",
    }, { status: 400 });
  }
  
  const existed = unlockVoice(language, personality, gender);
  
  return NextResponse.json({
    success: true,
    preference: existed ? undefined : undefined,
  });
}

/**
 * Handle voice evaluation request
 */
async function handleEvaluate(request: NextRequest): Promise<NextResponse<EvaluateResponse>> {
  const body: EvaluateRequest = await request.json();
  const { evaluations: rawEvaluations } = body;
  
  if (!rawEvaluations || rawEvaluations.length === 0) {
    return NextResponse.json({
      success: false,
      error: "No evaluations provided",
    }, { status: 400 });
  }
  
  // Create evaluation results
  const evaluations: VoiceEvaluationResult[] = rawEvaluations.map(e => 
    createVoiceEvaluation(e.voiceId, e.voiceName, e.scores, e.guideCharacter, e.notes)
  );
  
  // Rank evaluations
  const ranked = rankVoiceEvaluations(evaluations);
  const recommended = ranked.find(e => e.isRecommended);
  
  // Generate report
  const reportLines = [
    "═══════════════════════════════════════════════════════════════════",
    "                    VOICE EVALUATION RESULTS                       ",
    "═══════════════════════════════════════════════════════════════════",
    "",
  ];
  
  for (const eval_ of ranked) {
    const medal = eval_.rank === 1 ? "🥇" : eval_.rank === 2 ? "🥈" : eval_.rank === 3 ? "🥉" : "  ";
    const rec = eval_.isRecommended ? " ★ RECOMMENDED" : "";
    
    reportLines.push(`${medal} #${eval_.rank} ${eval_.voiceName} (${eval_.overallScore.toFixed(1)}/10)${rec}`);
    reportLines.push(`   Naturalness: ${eval_.scores.naturalness} | Warmth: ${eval_.scores.warmth} | Clarity: ${eval_.scores.clarity}`);
    reportLines.push(`   Emotional: ${eval_.scores.emotionalRange} | Museum Fit: ${eval_.scores.museumFit} | Human: ${eval_.scores.humanLikeness}`);
    if (eval_.notes) {
      reportLines.push(`   Notes: ${eval_.notes}`);
    }
    reportLines.push("");
  }
  
  if (recommended) {
    reportLines.push("═══════════════════════════════════════════════════════════════════");
    reportLines.push(`RECOMMENDATION: "${recommended.voiceName}" (Score: ${recommended.overallScore.toFixed(1)}/10)`);
    reportLines.push("═══════════════════════════════════════════════════════════════════");
  }
  
  return NextResponse.json({
    success: true,
    evaluations: ranked,
    recommendedVoiceId: recommended?.voiceId,
    report: reportLines.join("\n"),
  });
}

// ============================================================================
// GET /api/voice/compare
// Get all locked voice preferences or check similarity
// ============================================================================

export async function GET(request: NextRequest): Promise<NextResponse<LockedResponse | { success: boolean; similarity?: object; error?: string }>> {
  try {
    const url = new URL(request.url);
    const action = url.searchParams.get("action");
    
    if (action === "similarity") {
      // Check similarity between two voices
      const voice1Id = url.searchParams.get("voice1");
      const voice2Id = url.searchParams.get("voice2");
      
      if (!voice1Id || !voice2Id) {
        return NextResponse.json({
          success: false,
          error: "Missing voice1 or voice2 parameter",
        }, { status: 400 });
      }
      
      const voices = elevenlabsProvider.getAllVoices();
      const voice1 = voices.find(v => v.id === voice1Id);
      const voice2 = voices.find(v => v.id === voice2Id);
      
      if (!voice1 || !voice2) {
        return NextResponse.json({
          success: false,
          error: "One or both voices not found",
        }, { status: 404 });
      }
      
      const similarity = calculateVoiceSimilarity(voice1, voice2);
      
      return NextResponse.json({
        success: true,
        similarity,
      });
    }
    
    if (action === "samples") {
      // Get sample texts for comparison
      const language = (url.searchParams.get("language") || "en") as Language;
      const samples = COMPARISON_SAMPLES[language] || COMPARISON_SAMPLES.en;
      
      return NextResponse.json({
        success: true,
        samples,
      } as unknown as LockedResponse);
    }
    
    if (action === "voices") {
      // Get available voices for a language
      const language = (url.searchParams.get("language") || "en") as Language;
      const voices = elevenlabsProvider.getVoices(language);
      
      return NextResponse.json({
        success: true,
        voices,
      } as unknown as LockedResponse);
    }
    
    // Default: get all locked preferences
    const preferences = getAllLockedVoices();
    
    return NextResponse.json({
      success: true,
      preferences,
    });
  } catch (error) {
    console.error("[/api/voice/compare] GET Error:", error);
    return NextResponse.json(
      {
        success: false,
        preferences: [],
        error: "Failed to get locked preferences",
      } as LockedResponse,
      { status: 500 }
    );
  }
}
