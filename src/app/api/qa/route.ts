import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, commitRateLimitTicket, isRateLimited, RATE_LIMIT_QA } from "@/lib/rate-limit";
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
import {
  generateGroundedAnswer,
  type GroundedObjectData,
  type GroundedMuseumData,
  type GroundedQAResponse,
} from "@/lib/grounded-qa";
import type { Language } from "@/lib/i18n/languages";
import { safeJsonParse } from "@/lib/safe-json";

interface QARequest {
  question: string;
  museumId: string;
  visitPlanId?: string;
  currentStopId?: string;
  currentStopTitle?: string;
  /** Rich narration text from the scriptwriter (client-side, may be more complete than DB) */
  currentNarration?: string;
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
  /** Grounded Q&A response with sources */
  groundedResponse?: GroundedQAResponse;
  /** Whether the tour is paused for Q&A */
  tourPaused?: boolean;
  /** Narrative reconnection phrase */
  narrativeReconnection?: string;
  /** Whether the answer is grounded in real data */
  isGrounded?: boolean;
  /** What data sources were used */
  sources?: Array<{ type: string; name: string; url?: string }>;
  /** Whether uncertainty was expressed */
  uncertaintyExpressed?: boolean;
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
  // ── Rate limiting ──
  const rlResult = checkRateLimit(request, RATE_LIMIT_QA);
  if (isRateLimited(rlResult)) return rlResult as NextResponse<QAResponse>;
  const rateLimitTicket = rlResult;

  try {
    const body: QARequest = await request.json();
    const {
      question,
      museumId,
      visitPlanId,
      currentStopId,
      currentStopTitle,
      conversationHistory = [],
      language = "en",
    } = body;

    // Cap client-provided narration context (only used for template selection, not content)
    const currentNarration = typeof body.currentNarration === "string"
      ? body.currentNarration.slice(0, 2000)
      : undefined;

    // ── Input validation: length limits, type checks ──
    if (!question || !question.trim()) {
      return NextResponse.json(
        { success: false, error: "Question is required" },
        { status: 400 }
      );
    }

    // Cap question length — no legitimate question exceeds 500 chars
    const MAX_QUESTION_LENGTH = 500;
    if (question.length > MAX_QUESTION_LENGTH) {
      return NextResponse.json(
        { success: false, error: `Question exceeds maximum length of ${MAX_QUESTION_LENGTH} characters` },
        { status: 400 }
      );
    }

    if (!museumId || typeof museumId !== "string" || museumId.length > 100) {
      return NextResponse.json(
        { success: false, error: "Valid museumId is required" },
        { status: 400 }
      );
    }

    // Validate language — only supported values
    const VALID_LANGUAGES = ["en", "es", "he"];
    const validatedLanguage = VALID_LANGUAGES.includes(language) ? language : "en";

    // Cap conversation history to prevent memory exhaustion
    const MAX_HISTORY_ENTRIES = 20;
    const safeConversationHistory = Array.isArray(conversationHistory)
      ? conversationHistory.slice(-MAX_HISTORY_ENTRIES).map((entry) => ({
          role: entry.role === "user" || entry.role === "assistant" ? entry.role : "user" as const,
          content: typeof entry.content === "string" ? entry.content.slice(0, 1000) : "",
        }))
      : [];

    // Get current stop context if available
    let currentStop: VisitPlanStop | null = null;
    let visitPlan: VisitPlan | null = null;
    
    // GROUNDED Q&A: Fetch actual object and museum data from database
    let groundedObject: GroundedObjectData | undefined;
    let groundedMuseum: GroundedMuseumData | undefined;

    if (visitPlanId && currentStopId) {
      try {
        // ── SECURITY: Verify the caller owns this visit plan ──
        // Without this, any user could access another's plan data via Q&A.
        // Visit plans only contain public museum data, but the access pattern
        // must enforce ownership to prevent information enumeration.
        const visitorId = request.headers.get("x-visitor-id");
        const ownershipOk = visitorId
          ? await prisma.visitSession.findFirst({
              where: { visitPlanId, visitorId },
              select: { id: true },
            })
          : null;

        // Fetch visit plan and stop from database (only if ownership verified)
        const dbPlan = ownershipOk
          ? await prisma.visitPlan.findUnique({
              where: { id: visitPlanId },
              include: {
                stops: {
                  where: { id: currentStopId },
                  orderBy: { order: "asc" },
                },
              },
            })
          : null;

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
              sources: safeJsonParse(dbStop.provenanceSources, []),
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
          
          // =================================================================
          // GROUNDED Q&A: Fetch REAL object data from MuseumObject table
          // =================================================================
          // Try to find the actual museum object by matching the stop title
          const dbObject = await prisma.museumObject.findFirst({
            where: {
              title: dbStop.title,
              museum: {
                externalId: dbPlan.museumId,
              },
            },
            include: {
              museum: true,
            },
          });
          
          if (dbObject) {
            console.log(`[Grounded Q&A] Found object: ${dbObject.title} (${dbObject.id})`);
            
            // Build grounded object data
            groundedObject = {
              id: dbObject.id,
              title: dbObject.title,
              artist: dbObject.artist || undefined,
              artistBio: dbObject.artistBio || undefined,
              date: dbObject.date || undefined,
              period: dbObject.period || undefined,
              medium: dbObject.medium || undefined,
              dimensions: dbObject.dimensions || undefined,
              description: dbObject.description || undefined,
              shortDescription: dbObject.shortDescription || undefined,
              significance: dbObject.significance || undefined,
              visualDetails: dbObject.visualDetails || undefined,
              department: dbObject.department || undefined,
              culture: dbObject.culture || undefined,
              objectType: dbObject.objectType || undefined,
              galleryLocation: dbObject.galleryLocation || undefined,
              imageUrl: dbObject.primaryImageUrl || undefined,
              dataSource: dbObject.dataSource as GroundedObjectData["dataSource"],
              sourceUrl: dbObject.sourceUrl || undefined,
              confidence: dbObject.confidence,
            };
            
            // Build grounded museum data
            if (dbObject.museum) {
              const m = dbObject.museum;
              groundedMuseum = {
                id: m.id,
                externalId: m.externalId,
                name: m.name,
                city: m.city,
                country: m.country || undefined,
                address: m.address || undefined,
                officialWebsite: m.officialWebsite || undefined,
                openingHours: m.openingHours ? safeJsonParse(m.openingHours, undefined) : undefined,
                layoutNotes: m.layoutNotes || undefined,
                floorCount: m.floorCount || undefined,
                entranceInfo: m.entranceInfo || undefined,
              };
            }
          } else {
            console.log(`[Grounded Q&A] No object found for: ${dbStop.title}`);
            
            // Try to at least get museum data
            const dbMuseum = await prisma.museum.findUnique({
              where: { externalId: dbPlan.museumId },
            });
            
            if (dbMuseum) {
              groundedMuseum = {
                id: dbMuseum.id,
                externalId: dbMuseum.externalId,
                name: dbMuseum.name,
                city: dbMuseum.city,
                country: dbMuseum.country || undefined,
                address: dbMuseum.address || undefined,
                officialWebsite: dbMuseum.officialWebsite || undefined,
                openingHours: dbMuseum.openingHours ? safeJsonParse(dbMuseum.openingHours, undefined) : undefined,
                layoutNotes: dbMuseum.layoutNotes || undefined,
                floorCount: dbMuseum.floorCount || undefined,
                entranceInfo: dbMuseum.entranceInfo || undefined,
              };
            }
          }
        }
      } catch (err) {
        console.error("Error fetching visit plan:", err);
        // Continue without DB context
      }
    }
    
    // If we don't have museum data yet, try to fetch it
    if (!groundedMuseum && museumId) {
      try {
        const dbMuseum = await prisma.museum.findUnique({
          where: { externalId: museumId },
        });
        
        if (dbMuseum) {
          groundedMuseum = {
            id: dbMuseum.id,
            externalId: dbMuseum.externalId,
            name: dbMuseum.name,
            city: dbMuseum.city,
            country: dbMuseum.country || undefined,
            address: dbMuseum.address || undefined,
            officialWebsite: dbMuseum.officialWebsite || undefined,
            openingHours: dbMuseum.openingHours ? JSON.parse(dbMuseum.openingHours) : undefined,
            layoutNotes: dbMuseum.layoutNotes || undefined,
            floorCount: dbMuseum.floorCount || undefined,
            entranceInfo: dbMuseum.entranceInfo || undefined,
          };
        }
      } catch (err) {
        console.error("Error fetching museum:", err);
      }
    }

    // Check if this is a follow-up question (use sanitized history)
    const isFollowUp = safeConversationHistory.length > 0;

    // =========================================================================
    // GROUNDED Q&A: Use real object/museum data when available
    // =========================================================================
    // Priority order:
    // 1. Grounded Q&A with database object data (most reliable)
    // 2. Live Guide Q&A with current stop context
    // 3. Fallback conversational answer
    // =========================================================================
    
    if (groundedObject || groundedMuseum) {
      console.log(`[Grounded Q&A] Using grounded answer system`);
      console.log(`  Object: ${groundedObject?.title || "none"}`);
      console.log(`  Museum: ${groundedMuseum?.name || "none"}`);
      
      // Generate grounded answer using real data.
      // Prefer client-side narration (richer scriptwriter output) over DB fields.
      const narrativeCtx = currentNarration
        || currentStop?.contextSpoken
        || currentStop?.shortSpokenText;

      const groundedResponse = generateGroundedAnswer({
        question: question.slice(0, MAX_QUESTION_LENGTH),
        language: validatedLanguage as Language,
        object: groundedObject,
        museum: groundedMuseum,
        narrativeContext: narrativeCtx,
        previousQuestions: safeConversationHistory
          .filter(m => m.role === "user")
          .map(m => m.content),
      });
      
      console.log(`[Grounded Q&A] Response stats:`);
      console.log(`  Grounded: ${groundedResponse.isGrounded}`);
      console.log(`  Sources: ${groundedResponse.sources.length}`);
      console.log(`  Uncertainty expressed: ${groundedResponse.uncertaintyExpressed}`);
      console.log(`  Beyond sources: ${groundedResponse.beyondSources}`);
      
      commitRateLimitTicket(rateLimitTicket);
      return NextResponse.json({
        success: true,
        answer: groundedResponse.fullResponse,
        isFollowUp,
        groundedResponse,
        tourPaused: true,
        narrativeReconnection: groundedResponse.narrativeReconnection,
        isGrounded: groundedResponse.isGrounded,
        sources: groundedResponse.sources.map(s => ({
          type: s.type,
          name: s.name,
          url: s.url,
        })),
        uncertaintyExpressed: groundedResponse.uncertaintyExpressed,
      });
    }

    // Use Live Guide Q&A system for current stop context (legacy)
    if (currentStop) {
      console.log(`[Q&A] Using legacy live guide system (no grounded data)`);
      
      // Generate live guide response that pauses tour and reconnects to narrative.
      // Prefer client-side narration for richer context.
      const liveGuideResponse = generateLiveGuideResponse({
        question,
        currentStop,
        language: language as Language,
        narrativeContext: currentNarration || currentStop.contextSpoken || currentStop.shortSpokenText,
      });
      
      // Validate the response
      const validation = validateQAResponse(liveGuideResponse);
      if (!validation.isValid) {
        console.warn("[/api/qa] Live guide response validation warnings:", validation.violations);
      }
      
      commitRateLimitTicket(rateLimitTicket);
      return NextResponse.json({
        success: true,
        answer: liveGuideResponse.fullResponse,
        isFollowUp,
        liveGuideResponse,
        tourPaused: true, // Tour is paused for Q&A
        narrativeReconnection: liveGuideResponse.narrativeReconnection,
        isGrounded: false, // Not using grounded data
      });
    }

    // Fallback: Generate conversational answer without stop context
    console.log(`[Q&A] Using fallback conversational answer (no context)`);
    
    const answer = generateAnswer(
      question.slice(0, MAX_QUESTION_LENGTH),
      museumId,
      currentStop,
      visitPlan,
      safeConversationHistory,
      validatedLanguage as "en" | "es"
    );

    commitRateLimitTicket(rateLimitTicket);
    return NextResponse.json({
      success: true,
      answer,
      isFollowUp,
      tourPaused: true,
      isGrounded: false,
    });
  } catch (error) {
    // Log full error server-side, but never expose internals to client
    console.error("[/api/qa] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to process question",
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
