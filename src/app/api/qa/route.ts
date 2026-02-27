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
 * Generate conversational return phrases (multilingual).
 *
 * Rules:
 *   - Sound like a person resuming a conversation, not a robot.
 *   - Never hype. Never apologize for the interruption.
 *   - When we have the stop title, reference it to ground the return.
 */
const RETURN_PHRASES: Record<string, string[]> = {
  en: [
    "Now, where were we.",
    "Right — back to what we were looking at.",
    "Anyway. Let's keep going.",
    "Okay, back to the piece.",
  ],
  es: [
    "Bueno, ¿dónde estábamos?",
    "Bien — volvamos a lo que estábamos viendo.",
    "En fin. Sigamos.",
    "Bueno, de vuelta a la pieza.",
  ],
  he: [
    "אז, איפה היינו.",
    "נכון — חזרה למה שהסתכלנו עליו.",
    "בכל מקרה. נמשיך.",
    "אוקיי, חזרה ליצירה.",
  ],
};

/**
 * Return phrases that reference the specific stop title.
 * Used when currentStopTitle is available to make the transition grounded.
 */
const RETURN_PHRASES_WITH_TITLE: Record<string, ((title: string) => string)[]> = {
  en: [
    (t) => `Back to "${t}".`,
    (t) => `Right — we were looking at "${t}".`,
    (t) => `So, "${t}". Where were we.`,
  ],
  es: [
    (t) => `De vuelta a "${t}".`,
    (t) => `Bien — estábamos viendo "${t}".`,
    (t) => `Entonces, "${t}". ¿Dónde estábamos?`,
  ],
  he: [
    (t) => `חזרה ל"${t}".`,
    (t) => `נכון — הסתכלנו על "${t}".`,
    (t) => `אז, "${t}". איפה היינו.`,
  ],
};

/**
 * Generate contextual answer based on question and current tour context.
 *
 * This is the FALLBACK generator used when we have no grounded object data
 * from the database.  It must:
 *   - Never produce generic filler ("Every artwork has a story behind it.")
 *   - Cite provenance tier attributively, never impersonate museum staff.
 *   - Use uncertainty handling when data is thin, directing the visitor to
 *     the museum label, staff, or website rather than inventing facts.
 *   - Support en / es / he.
 */
async function generateAnswer(
  question: string,
  museumId: string,
  currentStop: VisitPlanStop | null,
  visitPlan: VisitPlan | null,
  conversationHistory: Array<{ role: "user" | "assistant"; content: string }> = [],
  language: "en" | "es" | "he" = "en"
): Promise<string> {
  const lowerQuestion = question.toLowerCase();
  
  // Museum context
  const museum = await getSyncedMuseum(museumId);
  const museumName = museum?.name || visitPlan?.museumName || (
    language === "es" ? "este museo" : language === "he" ? "המוזיאון הזה" : "this museum"
  );
  
  // Provenance + confidence
  const provenance = currentStop?.provenanceInfo?.provenance || "web-sourced";
  const confidence = currentStop?.provenanceInfo?.confidence || 0.5;
  
  // Specific-detail analysis
  const specificQuestion = asksForSpecifics(question, language);
  
  // Uncertainty gate
  const contextText = currentStop?.contextSpoken || currentStop?.shortSpokenText || "";
  const hasUsefulContext = contextText.length > 40; // more than a stub
  const useUncertainty = shouldUseUncertaintyHandling(
    confidence,
    provenance,
    !hasUsefulContext || specificQuestion.asksForSpecifics
  );
  
  // Provenance-attributive phrase (never impersonating)
  const { getAuthoritativePhrase, shouldAddAuthoritativePhrase } = require("@/lib/credibility");
  const shouldAddAuth = !useUncertainty && shouldAddAuthoritativePhrase(provenance);
  const authPhrase = shouldAddAuth ? getAuthoritativePhrase(provenance, language) : "";

  // Helper: build a useful-next-steps string
  const nextStepsHint = buildNextStepsHint(museumName, museum?.website, language);
  
  // ────────────────────────────────────────────────────────────────
  //  UNCERTAINTY PATH: express what we don't know, give next steps
  // ────────────────────────────────────────────────────────────────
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
      false,
      language
    );
    
    return formatUncertaintyResponse(uncertaintyResponse, generalContext, language);
  }

  // ────────────────────────────────────────────────────────────────
  //  QUESTION-TYPE ROUTING
  //  Each branch uses whatever real data we have and avoids filler.
  // ────────────────────────────────────────────────────────────────

  // ── "What does that mean?" ──
  if (/what does.*mean|qué significa|מה (זה|זאת) אומר/i.test(lowerQuestion)) {
    if (currentStop && hasUsefulContext) {
      return prefixAuth(authPhrase, i18nAnswer(language, {
        en: `"${currentStop.title}" — ${contextText}`,
        es: `"${currentStop.title}" — ${contextText}`,
        he: `"${currentStop.title}" — ${contextText}`,
      }));
    }
    return i18nAnswer(language, {
      en: `I don't have detailed background on this piece right now. ${nextStepsHint}`,
      es: `No tengo información detallada sobre esta pieza ahora mismo. ${nextStepsHint}`,
      he: `אין לי מידע מפורט על היצירה הזו כרגע. ${nextStepsHint}`,
    });
  }
  
  // ── "Who made/created this?" ──
  if (/who|quién|מי (?:יצר|צייר|עשה)/i.test(lowerQuestion)) {
    if (currentStop?.title && hasUsefulContext) {
      // Extract artist info from context if present
      const artistMatch = contextText.match(/\bby\s+([A-Z][^\.,]+)/i)
        || contextText.match(/\bde\s+([A-Z][^\.,]+)/i);
      if (artistMatch) {
        return prefixAuth(authPhrase, i18nAnswer(language, {
          en: `"${currentStop.title}" is by ${artistMatch[1].trim()}.`,
          es: `"${currentStop.title}" es de ${artistMatch[1].trim()}.`,
          he: `"${currentStop.title}" נוצרה על ידי ${artistMatch[1].trim()}.`,
        }));
      }
      // Have context but no artist name in it
      return i18nAnswer(language, {
        en: `The artist behind "${currentStop.title}" isn't in the information I have. The label next to the piece, or the museum's website, should have that. ${nextStepsHint}`,
        es: `El artista detrás de "${currentStop.title}" no está en la información que tengo. La etiqueta junto a la pieza o el sitio web del museo deberían tenerlo. ${nextStepsHint}`,
        he: `האמן מאחורי "${currentStop.title}" לא נמצא במידע שיש לי. התווית ליד היצירה, או אתר המוזיאון, אמורים לכלול את זה. ${nextStepsHint}`,
      });
    }
    return i18nAnswer(language, {
      en: `I don't have the artist information right now. ${nextStepsHint}`,
      es: `No tengo la información del artista ahora mismo. ${nextStepsHint}`,
      he: `אין לי את פרטי האמן כרגע. ${nextStepsHint}`,
    });
  }
  
  // ── "When was this made?" ──
  if (/when|cuándo|מתי|באיזו שנה/i.test(lowerQuestion)) {
    if (currentStop?.title && hasUsefulContext) {
      const dateMatch = contextText.match(/\b(\d{4})\b/)
        || contextText.match(/\b(\d+(?:st|nd|rd|th)?\s*century)\b/i)
        || contextText.match(/\b(siglo\s+[XVILCM]+)\b/i);
      if (dateMatch) {
        return prefixAuth(authPhrase, i18nAnswer(language, {
          en: `"${currentStop.title}" dates to ${dateMatch[1]}.`,
          es: `"${currentStop.title}" data de ${dateMatch[1]}.`,
          he: `"${currentStop.title}" מתוארכת ל-${dateMatch[1]}.`,
        }));
      }
      return i18nAnswer(language, {
        en: `I don't have a specific date for "${currentStop.title}". The museum label should have the year — or check the museum's online catalog. ${nextStepsHint}`,
        es: `No tengo una fecha específica para "${currentStop.title}". La etiqueta del museo debería tener el año. ${nextStepsHint}`,
        he: `אין לי תאריך ספציפי ל"${currentStop.title}". התווית במוזיאון אמורה לכלול את השנה. ${nextStepsHint}`,
      });
    }
    return i18nAnswer(language, {
      en: `I don't have dating information for this piece right now. ${nextStepsHint}`,
      es: `No tengo información sobre la fecha de esta pieza ahora mismo. ${nextStepsHint}`,
      he: `אין לי מידע על תאריך היצירה הזו כרגע. ${nextStepsHint}`,
    });
  }
  
  // ── "Why is this important / what does it mean?" ──
  if (/why|por qué|למה|מדוע/i.test(lowerQuestion)) {
    if (hasUsefulContext) {
      return prefixAuth(authPhrase, contextText);
    }
    return i18nAnswer(language, {
      en: `I don't have enough context to explain why right now. ${nextStepsHint}`,
      es: `No tengo suficiente contexto para explicar por qué ahora mismo. ${nextStepsHint}`,
      he: `אין לי מספיק הקשר כדי להסביר למה כרגע. ${nextStepsHint}`,
    });
  }
  
  // ── "Tell me more / go deeper" ──
  if (/tell me more|cuéntame más|go deeper|más profundo|ספר לי עוד|העמק/i.test(lowerQuestion)) {
    if (currentStop?.contextSpoken) {
      const deeperExplanation = createDeeperExplanation(
        currentStop.contextSpoken,
        currentStop.title,
        undefined,
        language
      );
      return deeperExplanation;
    }
    return i18nAnswer(language, {
      en: `I've shared what I have on this piece. For more depth, the museum label or a gallery attendant can fill in the gaps.`,
      es: `He compartido lo que tengo sobre esta pieza. Para más profundidad, la etiqueta del museo o un asistente de galería pueden complementar.`,
      he: `שיתפתי את מה שיש לי על היצירה הזו. לעומק נוסף, התווית במוזיאון או מדריך בגלריה יכולים להשלים.`,
    });
  }
  
  // ── "Explain it simpler" ──
  if (/simpler|más simple|explica más simple|יותר פשוט|הסבר בפשטות/i.test(lowerQuestion)) {
    if (currentStop?.contextSpoken) {
      return createSimplerExplanation(currentStop.contextSpoken, language);
    }
    return i18nAnswer(language, {
      en: `I don't have enough detail to simplify right now. Try asking about something specific you see.`,
      es: `No tengo suficiente detalle para simplificar ahora mismo. Intenta preguntar sobre algo específico que veas.`,
      he: `אין לי מספיק פרטים כדי לפשט כרגע. נסה לשאול על משהו ספציפי שאתה רואה.`,
    });
  }
  
  // ── "Recap" ──
  if (/recap|resumen|resumir|סיכום|תסכם/i.test(lowerQuestion)) {
    if (currentStop?.contextSpoken) {
      const mainIdea = currentStop.contextSpoken.split(".")[0] || currentStop.contextSpoken;
      return i18nAnswer(language, {
        en: `In short: ${mainIdea}.`,
        es: `En resumen: ${mainIdea}.`,
        he: `בקיצור: ${mainIdea}.`,
      });
    }
    return i18nAnswer(language, {
      en: `There isn't much to recap yet. What specifically caught your eye?`,
      es: `No hay mucho que resumir todavía. ¿Qué llamó tu atención específicamente?`,
      he: `אין הרבה מה לסכם עדיין. מה ספציפית תפס את תשומת לבך?`,
    });
  }
  
  // ── DEFAULT: contextual response using whatever we have ──
  if (currentStop && hasUsefulContext) {
    return prefixAuth(authPhrase, i18nAnswer(language, {
      en: `About "${currentStop.title}" — ${contextText}`,
      es: `Sobre "${currentStop.title}" — ${contextText}`,
      he: `על "${currentStop.title}" — ${contextText}`,
    }));
  }
  
  if (currentStop?.title) {
    // We have a title but no real context — be honest
    return i18nAnswer(language, {
      en: `I don't have detailed information on "${currentStop.title}" right now. ${nextStepsHint}`,
      es: `No tengo información detallada sobre "${currentStop.title}" ahora mismo. ${nextStepsHint}`,
      he: `אין לי מידע מפורט על "${currentStop.title}" כרגע. ${nextStepsHint}`,
    });
  }
  
  // No stop at all
  return i18nAnswer(language, {
    en: `I'm not sure which piece you're asking about. Could you tell me what you're looking at?`,
    es: `No estoy seguro de qué pieza estás preguntando. ¿Puedes decirme qué estás viendo?`,
    he: `אני לא בטוח על איזו יצירה אתה שואל. אפשר לספר לי על מה אתה מסתכל?`,
  });
}

// ── Utility helpers for generateAnswer ──

/** Pick the correct language string. */
function i18nAnswer(
  language: string,
  texts: Record<"en" | "es" | "he", string>,
): string {
  return texts[language as "en" | "es" | "he"] || texts.en;
}

/** Prefix an authoritative-source phrase when available. */
function prefixAuth(authPhrase: string, answer: string): string {
  return authPhrase ? `${authPhrase} ${answer}` : answer;
}

/** Build a "useful next steps" string pointing to label/staff/website. */
function buildNextStepsHint(museumName: string, website?: string, language: string = "en"): string {
  if (language === "es") {
    return website
      ? `Puedes consultar la etiqueta junto a la pieza, preguntar al personal, o visitar ${website}.`
      : `Puedes consultar la etiqueta junto a la pieza o preguntar al personal de ${museumName}.`;
  }
  if (language === "he") {
    return website
      ? `אפשר לבדוק את התווית ליד היצירה, לשאול את הצוות, או לבקר ב-${website}.`
      : `אפשר לבדוק את התווית ליד היצירה או לשאול את צוות ${museumName}.`;
  }
  return website
    ? `Check the label next to the piece, ask a staff member, or visit ${website}.`
    : `Check the label next to the piece, or ask a staff member at ${museumName}.`;
}

/**
 * Get return phrase for smooth transition back to tour.
 * When stopTitle is provided, ~50 % of the time we use a title-grounded phrase.
 */
function getReturnPhrase(language: string = "en", stopTitle?: string): string {
  // Optionally use a title-grounded variant
  if (stopTitle && Math.random() < 0.5) {
    const pool = RETURN_PHRASES_WITH_TITLE[language] || RETURN_PHRASES_WITH_TITLE.en;
    const fn = pool[Math.floor(Math.random() * pool.length)];
    return fn(stopTitle);
  }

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
            // Build narrative from actual data — never use generic filler.
            // If we have no data, leave fields empty rather than inventing content.
            narrative: {
              whyThisStopMatters: dbStop.shortSpokenText || "",
              whatToNotice: "",    // populated by grounded-qa when real visualDetails exist
              humanStory: "",     // populated by grounded-qa when real description exists
              emotionalHook: "",  // not synthesized without real content
              spokenNarration: dbStop.shortSpokenText || "",
              emotionalTone: {
                primaryTone: "curiosity",
                expressionPhrase: "",
              },
            },
          } as unknown as VisitPlanStop;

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
            openingHours: (dbMuseum.openingHours as Record<string, string> | null) ?? undefined,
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
    
    const answer = await generateAnswer(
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
 * Get a random return phrase for smooth tour continuation.
 * Optional query params: language (en|es|he), stopTitle (grounds the phrase).
 */
export async function GET(request: NextRequest): Promise<NextResponse<{ phrase: string }>> {
  const language = request.nextUrl.searchParams.get("language") || "en";
  const stopTitle = request.nextUrl.searchParams.get("stopTitle") || undefined;
  const phrase = getReturnPhrase(language, stopTitle);
  
  return NextResponse.json({ phrase });
}
