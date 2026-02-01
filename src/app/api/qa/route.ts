import { NextRequest, NextResponse } from "next/server";
import { getSyncedMuseum } from "@/lib/providers";
import { prisma } from "@/lib/db";
import type { VisitPlan, VisitPlanStop } from "@/types/tour";
import {
  shouldUseUncertaintyHandling,
  generateUncertaintyResponse,
  formatUncertaintyResponse,
  asksForSpecifics,
  generateGeneralContextForType,
} from "@/lib/uncertainty-handling";
import {
  createSimplerExplanation,
  createDeeperExplanation,
} from "@/lib/micro-learning";
import {
  generateLiveGuideResponse,
  validateQAResponse,
  type LiveGuideQAResponse,
} from "@/lib/live-guide-qa";
import type { Language } from "@/lib/i18n/languages";

interface QARequest {
  question: string;
  museumId: string;
  visitPlanId?: string;
  currentStopId?: string;
  conversationHistory?: Array<{ role: "user" | "assistant"; content: string }>;
  language?: "en" | "es";
}

interface QAResponse {
  success: boolean;
  answer?: string;
  /** Whether this was a follow-up question */
  isFollowUp?: boolean;
  /** Full live guide response with acknowledgment and reconnection */
  liveGuideResponse?: LiveGuideQAResponse;
  /** Whether the tour is paused for Q&A */
  tourPaused?: boolean;
  /** Narrative reconnection phrase */
  narrativeReconnection?: string;
  error?: string;
}

/**
 * Generate conversational return phrases (multilingual)
 */
const RETURN_PHRASES: Record<string, string[]> = {
  en: [
    "As I was saying...",
    "Let me continue...",
    "Back to what we were looking at...",
    "Where were we? Right...",
  ],
  es: [
    "Como decía...",
    "Déjame continuar...",
    "Volvamos a lo que estábamos viendo...",
    "¿Dónde estábamos? Ah sí...",
  ],
};

/**
 * Generate contextual answer based on question and current tour context
 * In production, this would use an LLM with the museum data as context
 */
function generateAnswer(
  question: string,
  museumId: string,
  currentStop: VisitPlanStop | null,
  visitPlan: VisitPlan | null,
  conversationHistory: Array<{ role: "user" | "assistant"; content: string }> = [],
  language: "en" | "es" = "en"
): string {
  const lowerQuestion = question.toLowerCase();
  
  // Check if this is a follow-up question
  const isFollowUp = conversationHistory.length > 0;
  
  // Get museum context
  const museum = getSyncedMuseum(museumId);
  const museumName = museum?.name || visitPlan?.museumName || "this museum";
  
  // Determine provenance for authoritative phrasing
  const provenance = currentStop?.provenanceInfo?.provenance || "web-sourced";
  const confidence = currentStop?.provenanceInfo?.confidence || 0.5;
  
  // Check if question asks for specific details
  const specificQuestion = asksForSpecifics(question, language);
  
  // Check if we should use uncertainty handling
  const hasSpecificDetails = currentStop?.title && currentStop?.contextSpoken;
  const useUncertainty = shouldUseUncertaintyHandling(
    confidence,
    provenance,
    !hasSpecificDetails || specificQuestion.asksForSpecifics
  );
  
  // Add authoritative phrase if appropriate (probabilistic, but not if using uncertainty)
  const { getAuthoritativePhrase, shouldAddAuthoritativePhrase } = require("@/lib/credibility");
  const shouldAddAuth = !useUncertainty && shouldAddAuthoritativePhrase(provenance);
  const authPhrase = shouldAddAuth ? getAuthoritativePhrase(provenance, language) : "";
  
  // Handle uncertainty if needed
  if (useUncertainty) {
    const generalContext = generateGeneralContextForType(
      specificQuestion.type,
      currentStop?.title || "",
      language
    );
    
    const uncertaintyResponse = generateUncertaintyResponse(
      question,
      confidence,
      provenance,
      museumName,
      false, // TODO: Check if there are related objects in the same section
      language
    );
    
    return formatUncertaintyResponse(uncertaintyResponse, generalContext, language);
  }

  // Common question patterns and responses
  if (lowerQuestion.includes("what does that mean") || lowerQuestion.includes("qué significa")) {
    if (currentStop) {
      const baseAnswer = language === "es"
        ? `"${currentStop.title}" se refiere a ${currentStop.contextSpoken || currentStop.shortSpokenText}. Es una pieza importante en la colección de ${museumName}.`
        : `"${currentStop.title}" refers to ${currentStop.contextSpoken || currentStop.shortSpokenText}. It's an important piece in ${museumName}'s collection.`;
      return authPhrase ? `${authPhrase} ${baseAnswer}` : baseAnswer;
    }
    return language === "es"
      ? "Me refiero a la pieza que estamos viendo ahora. ¿Hay algo específico que te gustaría saber más?"
      : "I'm referring to the piece we're looking at now. Is there something specific you'd like to know more about?";
  }
  
  if (lowerQuestion.includes("who") || lowerQuestion.includes("quién")) {
    if (currentStop?.title) {
      // Check if we have specific artist information
      const hasArtistInfo = currentStop.contextSpoken?.includes("by") || currentStop.contextSpoken?.includes("de");
      
      if (!hasArtistInfo && useUncertainty) {
        const uncertaintyResponse = generateUncertaintyResponse(
          question,
          confidence,
          provenance,
          museumName,
          false,
          language
        );
        const generalContext = generateGeneralContextForType("name", currentStop.title, language);
        return formatUncertaintyResponse(uncertaintyResponse, generalContext, language);
      }
      
      return language === "es"
        ? `Esta pieza, "${currentStop.title}", ${currentStop.contextSpoken || "es parte de la colección permanente."}`
        : `This piece, "${currentStop.title}", ${currentStop.contextSpoken || "is part of the permanent collection."}`;
    }
  }
  
  if (lowerQuestion.includes("when") || lowerQuestion.includes("cuándo")) {
    if (currentStop?.title) {
      // Check if we have specific date information
      const hasDateInfo = currentStop.contextSpoken?.match(/\d{4}/) || currentStop.contextSpoken?.includes("century");
      
      if (!hasDateInfo && useUncertainty) {
        const uncertaintyResponse = generateUncertaintyResponse(
          question,
          confidence,
          provenance,
          museumName,
          false,
          language
        );
        const generalContext = generateGeneralContextForType("date", currentStop.title, language);
        return formatUncertaintyResponse(uncertaintyResponse, generalContext, language);
      }
      
      return language === "es"
        ? `"${currentStop.title}" ${currentStop.contextSpoken || "fue creado en un período histórico significativo."}`
        : `"${currentStop.title}" ${currentStop.contextSpoken || "was created during a significant historical period."}`;
    }
  }
  
  if (lowerQuestion.includes("why") || lowerQuestion.includes("por qué")) {
    if (useUncertainty && !currentStop?.contextSpoken) {
      const uncertaintyResponse = generateUncertaintyResponse(
        question,
        confidence,
        provenance,
        museumName,
        false,
        language
      );
      const generalContext = generateGeneralContextForType("meaning", currentStop?.title || "", language);
      return formatUncertaintyResponse(uncertaintyResponse, generalContext, language);
    }
    
    return language === "es"
      ? `Es una excelente pregunta. ${currentStop?.contextSpoken || "Esta pieza es importante porque representa un momento clave en la historia del arte."}`
      : `That's a great question. ${currentStop?.contextSpoken || "This piece is important because it represents a key moment in art history."}`;
  }
  
  if (lowerQuestion.includes("tell me more") || lowerQuestion.includes("cuéntame más") || lowerQuestion.includes("go deeper") || lowerQuestion.includes("más profundo")) {
    if (currentStop?.contextSpoken) {
      const deeperExplanation = createDeeperExplanation(
        currentStop.contextSpoken,
        currentStop.title,
        undefined, // Artist info not always available
        language
      );
      return deeperExplanation;
    }
    return language === "es"
      ? "Hay mucho más que explorar aquí. ¿Qué te interesa más?"
      : "There's so much more to explore here. What interests you most?";
  }
  
  if (lowerQuestion.includes("simpler") || lowerQuestion.includes("más simple") || lowerQuestion.includes("explica más simple")) {
    if (currentStop?.contextSpoken) {
      const simplerExplanation = createSimplerExplanation(currentStop.contextSpoken, language);
      return simplerExplanation;
    }
    return language === "es"
      ? "En términos simples, esta pieza es importante en la historia del arte."
      : "In simple terms, this piece is important in art history.";
  }
  
  if (lowerQuestion.includes("recap") || lowerQuestion.includes("resumen") || lowerQuestion.includes("resumir")) {
    if (currentStop?.contextSpoken) {
      const mainIdea = currentStop.contextSpoken.split(".")[0] || currentStop.contextSpoken;
      return language === "es"
        ? `Para resumir: ${mainIdea}`
        : `To recap: ${mainIdea}`;
    }
    return language === "es"
      ? "No hay mucho que resumir en este momento. ¿Hay algo específico que te gustaría que repasara?"
      : "There's not much to recap right now. Is there something specific you'd like me to go over?";
  }
  
  // Default contextual response
  if (currentStop) {
    const baseAnswer = language === "es"
      ? `Sobre "${currentStop.title}"... ${currentStop.contextSpoken || currentStop.shortSpokenText}. ¿Hay algo más específico que te gustaría saber?`
      : `About "${currentStop.title}"... ${currentStop.contextSpoken || currentStop.shortSpokenText}. Is there something more specific you'd like to know?`;
    return authPhrase ? `${authPhrase} ${baseAnswer}` : baseAnswer;
  }
  
  return language === "es"
    ? "Estoy aquí para ayudarte. ¿Qué te gustaría saber sobre la colección?"
    : "I'm here to help. What would you like to know about the collection?";
}

/**
 * Get return phrase for smooth transition back to tour
 */
function getReturnPhrase(language: "en" | "es" = "en"): string {
  const phrases = RETURN_PHRASES[language] || RETURN_PHRASES.en;
  return phrases[Math.floor(Math.random() * phrases.length)];
}

/**
 * POST /api/qa
 * Process a question and return a conversational answer
 * 
 * Request:
 * - question: string
 * - museumId: string
 * - visitPlanId?: string
 * - currentStopId?: string
 * - conversationHistory?: Array<{role, content}>
 * - language?: "en" | "es"
 * 
 * Response:
 * - answer: string (conversational response)
 * - isFollowUp: boolean
 */
export async function POST(request: NextRequest): Promise<NextResponse<QAResponse>> {
  try {
    const body: QARequest = await request.json();
    const {
      question,
      museumId,
      visitPlanId,
      currentStopId,
      conversationHistory = [],
      language = "en",
    } = body;

    if (!question || !question.trim()) {
      return NextResponse.json(
        { success: false, error: "Question is required" },
        { status: 400 }
      );
    }

    if (!museumId) {
      return NextResponse.json(
        { success: false, error: "museumId is required" },
        { status: 400 }
      );
    }

    // Get current stop context if available
    let currentStop: VisitPlanStop | null = null;
    let visitPlan: VisitPlan | null = null;

    if (visitPlanId && currentStopId) {
      try {
        // Fetch visit plan and stop from database
        const dbPlan = await prisma.visitPlan.findUnique({
          where: { id: visitPlanId },
          include: {
            stops: {
              where: { id: currentStopId },
              orderBy: { order: "asc" },
            },
          },
        });

        if (dbPlan && dbPlan.stops.length > 0) {
          const dbStop = dbPlan.stops[0];
          currentStop = {
            id: dbStop.id,
            order: dbStop.order,
            title: dbStop.title,
            sectionHint: dbStop.sectionHint,
            durationMin: dbStop.durationMin,
            shortSpokenText: dbStop.shortSpokenText,
            walkingInstruction: dbStop.walkingInstruction,
            arrivalSpoken: dbStop.shortSpokenText, // Fallback
            lookAtSpoken: dbStop.shortSpokenText, // Fallback
            contextSpoken: dbStop.shortSpokenText, // Fallback
            transitionSpoken: dbStop.walkingInstruction, // Fallback
            dataProvenance: dbStop.dataProvenance as VisitPlanStop["dataProvenance"],
            provenanceInfo: {
              provenance: dbStop.dataProvenance as VisitPlanStop["dataProvenance"],
              sources: JSON.parse(dbStop.provenanceSources || "[]"),
              confidence: dbStop.provenanceConfidence,
              note: dbStop.provenanceNote || undefined,
            },
            narrative: {
              whyThisStopMatters: dbStop.shortSpokenText || "This piece is significant.",
              whatToNotice: "Take a moment to observe the details.",
              humanStory: "Every artwork has a story behind it.",
              emotionalHook: "Consider how this makes you feel.",
              spokenNarration: dbStop.shortSpokenText || "",
              emotionalTone: {
                primaryTone: "curiosity",
                expressionPhrase: "Let me share something fascinating with you...",
              },
            },
          };

          visitPlan = {
            id: dbPlan.id,
            museumId: dbPlan.museumId,
            museumName: dbPlan.museumName,
            estimatedDurationMin: dbPlan.estimatedDurationMin,
            createdAt: dbPlan.createdAt.toISOString(),
            stops: [], // We don't need all stops for Q&A
            conflicts: [], // Conflicts not needed for Q&A context
          };
        }
      } catch (err) {
        console.error("Error fetching visit plan:", err);
        // Continue without DB context
      }
    }

    // Check if this is a follow-up question
    const isFollowUp = conversationHistory.length > 0;

    // Use Live Guide Q&A system for current stop context
    if (currentStop) {
      // Generate live guide response that pauses tour and reconnects to narrative
      const liveGuideResponse = generateLiveGuideResponse({
        question,
        currentStop,
        language: language as Language,
        narrativeContext: currentStop.contextSpoken || currentStop.shortSpokenText,
      });
      
      // Validate the response
      const validation = validateQAResponse(liveGuideResponse);
      if (!validation.isValid) {
        console.warn("[/api/qa] Live guide response validation warnings:", validation.violations);
      }
      
      return NextResponse.json({
        success: true,
        answer: liveGuideResponse.fullResponse,
        isFollowUp,
        liveGuideResponse,
        tourPaused: true, // Tour is paused for Q&A
        narrativeReconnection: liveGuideResponse.narrativeReconnection,
      });
    }

    // Fallback: Generate conversational answer without stop context
    const answer = generateAnswer(
      question,
      museumId,
      currentStop,
      visitPlan,
      conversationHistory,
      language
    );

    return NextResponse.json({
      success: true,
      answer,
      isFollowUp,
      tourPaused: true,
    });
  } catch (error) {
    console.error("[/api/qa] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to process question",
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/qa/return-phrase
 * Get a random return phrase for smooth tour continuation
 */
export async function GET(request: NextRequest): Promise<NextResponse<{ phrase: string }>> {
  const language = (request.nextUrl.searchParams.get("language") || "en") as "en" | "es";
  const phrase = getReturnPhrase(language);
  
  return NextResponse.json({ phrase });
}
