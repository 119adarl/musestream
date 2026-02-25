/**
 * Live Guide Q&A System
 * Integrates user questions into the tour narrative naturally
 * 
 * ============================================================================
 * CRITICAL RULES FOR LIVE GUIDE Q&A
 * ============================================================================
 * 
 * 1. QUESTIONS PAUSE THE TOUR
 *    - The guide stops mid-narrative
 *    - Acknowledges the interruption naturally
 *    - Gives full attention to the question
 * 
 * 2. ANSWERS REFERENCE CURRENT STOP
 *    - Every answer connects to what we're looking at
 *    - Use the object as anchor for the response
 *    - Don't give generic encyclopedic answers
 * 
 * 3. RECONNECT TO NARRATIVE AFTER ANSWERING
 *    - Bridge back to where we were
 *    - Reference what we were discussing
 *    - Resume with context, not abruptly
 * 
 * 4. FEEL LIKE A LIVE GUIDE, NOT A CHATBOT
 *    - "Oh, good question about that..."
 *    - "I'm glad you asked..."
 *    - "Actually, since you mention it..."
 *    - NOT: "Your question has been received."
 * 
 * FORBIDDEN:
 *   - Generic chatbot responses
 *   - Answers disconnected from current stop
 *   - Abrupt returns to tour without bridge
 *   - Formal/corporate language
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";
import type { VisitPlanStop } from "@/types/tour";

// ============================================================================
// TYPES
// ============================================================================

export interface LiveGuideQAInput {
  /** The visitor's question */
  question: string;
  /** Current stop data */
  currentStop: VisitPlanStop;
  /** Language for response */
  language: Language;
  /** What the guide was saying before the question */
  narrativeContext?: string;
  /** Stop index for pacing context */
  stopIndex?: number;
  /** Total stops for tour context */
  totalStops?: number;
  /** Previous questions in this conversation */
  previousQuestions?: string[];
  /** Social mode — affects Q&A acknowledgment style */
  socialMode?: string;
  /**
   * TRUST FIX (F7): Data provenance for the current stop.
   * When set, the Q&A system hedges answers for low-trust stops.
   * Values: "museum-verified" | "curated-verified" | "web-sourced" | "general-context"
   */
  provenanceType?: string;
  /**
   * TRUST FIX (F7): Confidence level for the current stop.
   * 0-1 numeric. Below 0.6 triggers hedging language.
   */
  confidenceLevel?: number;
}

export interface LiveGuideQAResponse {
  /** Acknowledgment of the question (pause moment) */
  acknowledgment: string;
  /** The answer to the question, referencing current stop */
  answer: string;
  /** Bridge back to the narrative */
  narrativeReconnection: string;
  /** Full response combining all elements */
  fullResponse: string;
  /** Whether this question relates to the current stop */
  isStopRelevant: boolean;
  /** Emotional tone of the response */
  tone: "warm" | "thoughtful" | "enthusiastic" | "gentle";
}

// ============================================================================
// QUESTION ACKNOWLEDGMENTS
// ============================================================================

/**
 * Natural ways to acknowledge a question (pause moment)
 * These make the visitor feel heard before answering
 */
const ACKNOWLEDGMENTS: FullLanguageRecord<{
  general: string[];
  curious: string[];
  clarification: string[];
  deepDive: string[];
}> = langRecord({
  en: {
    general: [
      "Oh, good question.",
      "I'm glad you asked that.",
      "Actually, that's really worth talking about.",
      "Ah, you noticed that too?",
      "That's exactly what I hoped someone would ask.",
      "You know, a lot of people wonder about that.",
    ],
    curious: [
      "Oh, that's a fun one to answer.",
      "Good — that's a worthwhile question.",
      "Great eye for detail.",
      "That's the question that really gets at it.",
      "You're asking the right questions.",
    ],
    clarification: [
      "Let me make sure I explain that clearly.",
      "Good that you asked — let me clarify.",
      "Fair enough, let me say more about that.",
      "I should have explained that better.",
      "Let me back up and give you more context.",
    ],
    deepDive: [
      "Oh, you want to go deeper? Let's do it.",
      "Now we're getting into the good stuff.",
      "That's the kind of question that deserves a real answer.",
      "You're asking a question scholars still debate.",
      "This is exactly the conversation I was hoping to have.",
    ],
  },
  es: {
    general: [
      "Buena pregunta.",
      "Me alegra que preguntes eso.",
      "En realidad, es algo que me encanta explicar.",
      "Ah, ¿tú también notaste eso?",
      "Eso es exactamente lo que esperaba que alguien preguntara.",
    ],
    curious: [
      "Esa es divertida de responder.",
      "Me encanta que tengas curiosidad por eso.",
      "Buen ojo para los detalles.",
      "Esa es la pregunta que realmente llega al punto.",
    ],
    clarification: [
      "Déjame asegurarme de explicar eso claramente.",
      "Bien que preguntas — déjame aclarar.",
      "Justo, déjame explicar más sobre eso.",
      "Debí haber explicado eso mejor.",
    ],
    deepDive: [
      "¿Quieres profundizar? Me encanta.",
      "Ahora estamos entrando en lo bueno.",
      "Ese tipo de pregunta merece una respuesta real.",
      "Estás haciendo una pregunta que los expertos todavía debaten.",
    ],
  },
  he: {
    general: [
      "אוי, שאלה טובה.",
      "אני שמח שאתה שואל את זה.",
      "למעשה, זה משהו שאני אוהב לדבר עליו.",
      "אה, גם אתה שמת לב לזה?",
      "זה בדיוק מה שקיוויתי שמישהו ישאל.",
    ],
    curious: [
      "זו שאלה כיפית לענות עליה.",
      "אני אוהב שאתה סקרן לגבי זה.",
      "עין טובה לפרטים.",
      "זו השאלה שבאמת מגיעה לעניין.",
    ],
    clarification: [
      "תן לי לוודא שאני מסביר את זה ברור.",
      "טוב ששאלת — תן לי להבהיר.",
      "בסדר, תן לי להגיד עוד על זה.",
      "הייתי צריך להסביר את זה יותר טוב.",
    ],
    deepDive: [
      "אוי, אתה רוצה להעמיק? אני אוהב את זה.",
      "עכשיו אנחנו נכנסים לדברים הטובים.",
      "סוג כזה של שאלה ראוי לתשובה אמיתית.",
      "אתה שואל שאלה שחוקרים עדיין מתווכחים עליה.",
    ],
  },
});

// ============================================================================
// NARRATIVE RECONNECTIONS
// ============================================================================

/**
 * Ways to bridge back to the tour narrative after answering
 * These prevent abrupt returns and maintain flow
 */
const NARRATIVE_BRIDGES: FullLanguageRecord<{
  backToStop: string[];
  continuingThought: string[];
  relatedPoint: string[];
  movingOn: string[];
}> = langRecord({
  en: {
    backToStop: [
      "But coming back to what we're looking at here...",
      "Anyway, back to this piece in front of us...",
      "So, returning to what I was showing you...",
      "Which actually connects to what we're seeing right now...",
      "And that brings us back to this...",
    ],
    continuingThought: [
      "As I was saying before you asked...",
      "So, picking up where we left off...",
      "Where was I? Right...",
      "Let me continue what I was telling you...",
      "To finish the thought I started...",
    ],
    relatedPoint: [
      "And actually, your question connects to something else about this piece...",
      "Since you brought that up, there's another detail here you might appreciate...",
      "That reminds me of something else I wanted to show you here...",
      "Speaking of which, look at this part...",
    ],
    movingOn: [
      "Now, with that in mind, let's look closer...",
      "Good question. Now let me show you what comes next...",
      "Great. So, continuing our journey...",
      "Perfect. Let's keep going with what I wanted to share...",
    ],
  },
  es: {
    backToStop: [
      "Pero volviendo a lo que estamos viendo aquí...",
      "En fin, de vuelta a esta pieza frente a nosotros...",
      "Entonces, regresando a lo que te estaba mostrando...",
      "Lo cual en realidad conecta con lo que estamos viendo ahora...",
    ],
    continuingThought: [
      "Como decía antes de tu pregunta...",
      "Entonces, retomando donde lo dejamos...",
      "¿Dónde estaba? Ah sí...",
      "Déjame continuar lo que te estaba contando...",
    ],
    relatedPoint: [
      "Y de hecho, tu pregunta conecta con algo más sobre esta pieza...",
      "Ya que mencionas eso, hay otro detalle aquí que podrías apreciar...",
      "Eso me recuerda algo más que quería mostrarte aquí...",
    ],
    movingOn: [
      "Ahora, con eso en mente, miremos más de cerca...",
      "Buena pregunta. Ahora déjame mostrarte lo que sigue...",
      "Perfecto. Continuemos con nuestro viaje...",
    ],
  },
  he: {
    backToStop: [
      "אבל חוזר למה שאנחנו מסתכלים עליו כאן...",
      "בכל מקרה, חזרה ליצירה הזו מולנו...",
      "אז, חוזר למה שהראיתי לך...",
      "מה שבעצם מתחבר למה שאנחנו רואים עכשיו...",
    ],
    continuingThought: [
      "כמו שאמרתי לפני שאלתך...",
      "אז, ממשיך מאיפה שהפסקנו...",
      "איפה הייתי? נכון...",
      "תן לי להמשיך את מה שסיפרתי לך...",
    ],
    relatedPoint: [
      "ובעצם, השאלה שלך מתחברת למשהו אחר על היצירה הזו...",
      "כבר שהעלית את זה, יש עוד פרט כאן שאולי תעריך...",
      "זה מזכיר לי משהו אחר שרציתי להראות לך כאן...",
    ],
    movingOn: [
      "עכשיו, עם זה בראש, בואו נסתכל מקרוב...",
      "שאלה טובה. עכשיו תן לי להראות לך מה הלאה...",
      "מושלם. בואו נמשיך עם המסע שלנו...",
    ],
  },
});

// ============================================================================
// ANSWER TEMPLATES
// ============================================================================

/**
 * Templates for connecting answers to the current stop
 */
const STOP_REFERENCE_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Looking at {stopTitle} here, {answer}",
    "Right here, with {stopTitle} in front of us, {answer}",
    "See how in this piece, {answer}",
    "What you're asking about is actually visible right here — {answer}",
    "In {stopTitle}, you can see exactly what you're asking about: {answer}",
  ],
  es: [
    "Mirando {stopTitle} aquí, {answer}",
    "Justo aquí, con {stopTitle} frente a nosotros, {answer}",
    "Mira cómo en esta pieza, {answer}",
    "Lo que preguntas es visible justo aquí — {answer}",
    "En {stopTitle}, puedes ver exactamente lo que preguntas: {answer}",
  ],
  he: [
    "מסתכלים על {stopTitle} כאן, {answer}",
    "ממש כאן, עם {stopTitle} מולנו, {answer}",
    "תראה איך ביצירה הזו, {answer}",
    "מה ששואל זה בעצם נראה ממש כאן — {answer}",
    "ב{stopTitle}, אתה יכול לראות בדיוק את מה ששאלת: {answer}",
  ],
});

// ============================================================================
// QUESTION ANALYSIS
// ============================================================================

export type QuestionType = 
  | "what"       // What is this? What does that mean?
  | "who"        // Who made this? Who is depicted?
  | "when"       // When was this made?
  | "why"        // Why did they make this? Why is it here?
  | "how"        // How was this made?
  | "deeper"     // Tell me more / go deeper
  | "simpler"    // Explain simpler
  | "compare"    // How does this compare to...?
  | "personal"   // What do you think? What's your favorite?
  | "practical"  // Where's the bathroom? How long is left?
  | "general";   // General/other questions

/**
 * Analyze the type and intent of a question
 */
export function analyzeQuestion(question: string, language: Language): {
  type: QuestionType;
  isStopRelevant: boolean;
  requiresDeepAnswer: boolean;
  tone: "warm" | "thoughtful" | "enthusiastic" | "gentle";
} {
  const lowerQ = question.toLowerCase();
  
  // Check for practical/logistical questions (not stop-relevant)
  const practicalPatterns = [
    /bathroom|restroom|toilet|baño/i,
    /exit|salida|יציאה/i,
    /how long|cuánto tiempo|כמה זמן/i,
    /cafe|coffee|café|קפה/i,
    /gift shop|tienda|חנות/i,
    /close|closing|cierra|סוגר/i,
  ];
  
  for (const pattern of practicalPatterns) {
    if (pattern.test(lowerQ)) {
      return {
        type: "practical",
        isStopRelevant: false,
        requiresDeepAnswer: false,
        tone: "gentle",
      };
    }
  }
  
  // Check for depth requests
  if (/tell me more|more about|go deeper|profundizar|cuéntame más|ספר לי עוד|העמק/i.test(lowerQ)) {
    return {
      type: "deeper",
      isStopRelevant: true,
      requiresDeepAnswer: true,
      tone: "enthusiastic",
    };
  }
  
  if (/simpler|explain again|más simple|פשוט יותר|הסבר שוב/i.test(lowerQ)) {
    return {
      type: "simpler",
      isStopRelevant: true,
      requiresDeepAnswer: false,
      tone: "gentle",
    };
  }
  
  // Check for personal/opinion questions
  if (/what do you think|your favorite|tu favorito|מה אתה חושב|האהוב עליך/i.test(lowerQ)) {
    return {
      type: "personal",
      isStopRelevant: true,
      requiresDeepAnswer: false,
      tone: "warm",
    };
  }
  
  // Check for comparison questions
  if (/compare|similar|different|comparar|parecido|diferente|להשוות|דומה|שונה/i.test(lowerQ)) {
    return {
      type: "compare",
      isStopRelevant: true,
      requiresDeepAnswer: true,
      tone: "thoughtful",
    };
  }
  
  // Standard question words
  if (/^what|^qué|^מה/i.test(lowerQ)) {
    return { type: "what", isStopRelevant: true, requiresDeepAnswer: false, tone: "thoughtful" };
  }
  if (/^who|^quién|^מי/i.test(lowerQ)) {
    return { type: "who", isStopRelevant: true, requiresDeepAnswer: false, tone: "thoughtful" };
  }
  if (/^when|^cuándo|^מתי/i.test(lowerQ)) {
    return { type: "when", isStopRelevant: true, requiresDeepAnswer: false, tone: "thoughtful" };
  }
  if (/^why|^por qué|^למה/i.test(lowerQ)) {
    return { type: "why", isStopRelevant: true, requiresDeepAnswer: true, tone: "thoughtful" };
  }
  if (/^how|^cómo|^איך/i.test(lowerQ)) {
    return { type: "how", isStopRelevant: true, requiresDeepAnswer: true, tone: "enthusiastic" };
  }
  
  // Default: assume it's about the current stop
  return {
    type: "general",
    isStopRelevant: true,
    requiresDeepAnswer: false,
    tone: "warm",
  };
}

// ============================================================================
// MAIN Q&A FUNCTION
// ============================================================================

/**
 * Generate a live guide response to a visitor question
 * This integrates the Q&A naturally into the tour narrative
 */
export function generateLiveGuideResponse(input: LiveGuideQAInput): LiveGuideQAResponse {
  const { question, currentStop, language, narrativeContext, socialMode } = input;
  
  // Analyze the question
  const analysis = analyzeQuestion(question, language);
  
  // Select appropriate acknowledgment — group mode uses group-specific phrasing
  let acknowledgment: string;
  if (socialMode === "group") {
    const groupAcks: Record<string, string[]> = {
      en: [
        "Good question from the group — let me answer that real quick.",
        "Someone asked a great question. Short answer for everyone:",
        "Hold on, everyone. This is a good one.",
        "Glad someone spoke up. Here's the deal:",
        "Great question — and the rest of you should hear this too.",
      ],
      es: [
        "Buena pregunta del grupo — déjenme responder rápido.",
        "Alguien hizo una gran pregunta. Respuesta corta para todos:",
        "Esperen todos. Esta es buena.",
        "Me alegra que alguien pregunte. Así está la cosa:",
        "Gran pregunta — y el resto debería escuchar esto también.",
        "Eso me lo preguntan mucho. Va la respuesta para todos.",
        "Paren un segundo. Esto vale la pena escucharlo.",
      ],
      he: [
        "שאלה טובה מהקבוצה — תנו לי לענות מהר.",
        "מישהו שאל שאלה מעולה. תשובה קצרה לכולם:",
        "רגע, כולם. זו שאלה טובה.",
        "שמח שמישהו פתח את הפה. ככה זה עובד:",
        "שאלה מצוינת — וכל השאר צריכים לשמוע את זה גם.",
      ],
    };
    const pool = groupAcks[language] || groupAcks.en;
    acknowledgment = pool[Math.floor(Math.random() * pool.length)];
  } else if (socialMode === "analytical") {
    const analyticalAcks: Record<string, string[]> = {
      en: [
        "Good question. Here's what the evidence shows.",
        "Legitimate question. Let me give you the documented answer.",
        "That has a specific answer. Here it is.",
        "Fair question. The data indicates the following.",
        "Let me address that with what we actually know.",
      ],
      es: [
        "Buena pregunta. Esto es lo que muestra la evidencia.",
        "Pregunta legítima. Aquí está la respuesta documentada.",
        "Eso tiene una respuesta específica.",
        "Pregunta justa. Los datos indican lo siguiente.",
        "Déjame responder con lo que realmente sabemos.",
      ],
      he: [
        "שאלה טובה. הנה מה שהראיות מראות.",
        "שאלה לגיטימית. הנה התשובה המתועדת.",
        "לזה יש תשובה ספציפית.",
      ],
    };
    const pool = analyticalAcks[language] || analyticalAcks.en;
    acknowledgment = pool[Math.floor(Math.random() * pool.length)];
  } else if (socialMode === "visually_impaired") {
    const viAcks: Record<string, string[]> = {
      en: [
        "Good question. Let me answer that.",
        "I'm glad you asked. Here's the thing:",
        "That's a great question. Let me tell you.",
        "Sure — here's what I can tell you about that.",
        "You're onto something. Let me explain.",
      ],
      es: [
        "Buena pregunta. Déjame responder.",
        "Me alegra que preguntes. El tema es:",
        "Excelente pregunta. Te cuento.",
        "Claro — esto es lo que puedo decirte.",
        "Vas por buen camino. Déjame explicar.",
      ],
      he: [
        "שאלה טובה. תן לי לענות.",
        "אני שמח ששאלת. ככה זה עובד:",
        "שאלה מצוינת. אני מסביר.",
      ],
    };
    const pool = viAcks[language] || viAcks.en;
    acknowledgment = pool[Math.floor(Math.random() * pool.length)];
  } else if (socialMode === "decolonial") {
    const decolonialAcks: Record<string, string[]> = {
      en: [
        "That's exactly the kind of question this tour is built around.",
        "Good question. Let me answer that directly, not defensively.",
        "That's a fair question. Let me give you what I know and be clear about what I don't.",
        "I'm glad you asked that. It's uncomfortable, and it should be.",
        "That question gets at something most museum tours skip over entirely.",
      ],
      es: [
        "Esa es exactamente el tipo de pregunta en torno a la cual está construido este recorrido.",
        "Bien. Déjame responder eso con honestidad, no a la defensiva.",
        "Es una pregunta justa. Déjame darte lo que sé y ser claro sobre lo que no sé.",
        "Me alegra que preguntes eso. Es incómodo, y debería serlo.",
        "Esa pregunta llega a algo que la mayoría de los recorridos omiten.",
      ],
      he: [
        "זו בדיוק סוג השאלה שהסיור הזה בנוי סביבה.",
        "טוב. תן/י לי לענות על זה בכנות, לא בהגנתיות.",
        "זו שאלה הוגנת. תן/י לי לתת לך מה שאני יודע/ת.",
      ],
    };
    const pool = decolonialAcks[language] || decolonialAcks.en;
    acknowledgment = pool[Math.floor(Math.random() * pool.length)];
  } else if (socialMode === "speed") {
    const speedAcks: Record<string, string[]> = {
      en: [
        "Quick answer:",
        "Short version:",
        "In brief:",
      ],
      es: [
        "Respuesta rápida:",
        "En resumen:",
      ],
      he: [
        "בקצרה:",
        "תשובה מהירה:",
      ],
    };
    const pool = speedAcks[language] || speedAcks.en;
    acknowledgment = pool[Math.floor(Math.random() * pool.length)];
  } else if (socialMode === "intellectual") {
    const intellectualAcks: Record<string, string[]> = {
      en: [
        "That's exactly the kind of question that makes this interesting. Let me address it properly.",
        "Good — that's a scholarly question. Here's what the evidence suggests.",
        "I appreciate the depth of that question. Let me give you a nuanced answer.",
        "That's been debated. Here's where the scholarship currently stands.",
        "Excellent question. Let me give you the short answer and then the longer one.",
      ],
      es: [
        "Esa es exactamente la pregunta interesante. Permíteme responder con rigor.",
        "Buena pregunta académica. Esto es lo que sugiere la evidencia.",
        "Eso se ha debatido. Aquí está el estado actual del estudio.",
        "Aprecio la profundidad de esa pregunta. Déjame darte una respuesta con matices.",
        "Excelente pregunta. Primero la respuesta corta y luego la larga.",
      ],
      he: [
        "זו בדיוק השאלה שהופכת את זה למעניין. תן/י לי לענות כראוי.",
        "שאלה טובה. הנה מה שהמחקר מראה כרגע.",
        "זה נידון. הנה איפה העמדה האקדמית נמצאת.",
      ],
    };
    const pool = intellectualAcks[language] || intellectualAcks.en;
    acknowledgment = pool[Math.floor(Math.random() * pool.length)];
  } else if (socialMode === "relaxed") {
    const relaxedAcks: Record<string, string[]> = {
      en: [
        "That's a lovely question. Let me explain simply.",
        "Good question. Let me answer that clearly.",
        "I'm glad you asked. Here's the simple answer.",
        "Of course. Let me go over that for you.",
        "No problem. Let me explain that again, nice and slow.",
        "That's a great thing to ask. I'll keep it short and clear.",
        "Let me take my time with that one. It's a good question.",
      ],
      es: [
        "Buena pregunta. Déjame explicar con calma.",
        "Me alegra que preguntes. Aquí va la respuesta sencilla.",
        "Claro. Déjame repasar eso para ti.",
        "Buena pregunta. Voy despacio.",
        "Qué buena pregunta. Voy a ser breve y claro.",
        "Déjame tomarme un momento para eso. Es buena pregunta.",
        "Sin problema. Déjame explicar eso otra vez, con calma.",
      ],
      he: [
        "שאלה יפה. בוא אסביר בפשטות.",
        "שאלה טובה. הנה תשובה ברורה.",
        "שמח שאת/ה שואל/ת. בוא נעבור על זה.",
        "שאלה מצוינת. אני אסביר לאט.",
      ],
    };
    const pool = relaxedAcks[language] || relaxedAcks.en;
    acknowledgment = pool[Math.floor(Math.random() * pool.length)];
  } else if (socialMode === "field_trip") {
    // FIX B6/B12: Field-trip-specific Q&A — quick, warm, classroom-appropriate.
    // Practical questions (lunch, bathroom) get deflected to the teacher.
    const isPracticalQuestion = /\b(lunch|bathroom|restroom|bus|leave|snack|water|gift shop|when.*go)\b/i.test(question);
    if (isPracticalQuestion) {
      const deflectors: Record<string, string[]> = {
        en: [
          "Good question — but ask your teacher about that one. I'm here for the art.",
          "That's a logistics question. Your teacher's got you. Back to the good stuff —",
          "Fair question. Teacher's department. Now, look at this —",
        ],
        es: [
          "Buena pregunta — pero pregúntale a tu profesor. Yo estoy para el arte.",
          "Eso es logística. Tu profesor te ayuda. Volvamos a lo bueno —",
        ],
        he: [
          "שאלה טובה — אבל תשאלו את המורה. אני כאן בשביל האמנות.",
          "זו שאלה לוגיסטית. המורה יעזור. חזרה לדברים הטובים —",
        ],
      };
      const pool = deflectors[language] || deflectors.en;
      acknowledgment = pool[Math.floor(Math.random() * pool.length)];
    } else {
      const ftAcks: Record<string, string[]> = {
        en: [
          "Good question. Quick answer for everyone:",
          "Someone's paying attention. Here's the deal:",
          "Love that question. Here's what I know:",
          "Great question — everyone listen up for this one.",
          "I was hoping someone would ask that. Here's the answer:",
        ],
        es: [
          "Buena pregunta. Respuesta rápida para todos:",
          "Alguien está prestando atención. Aquí va:",
          "Me encanta esa pregunta. Esto es lo que sé:",
        ],
        he: [
          "שאלה טובה. תשובה מהירה לכולם:",
          "מישהו שם לב. הנה העניין:",
          "אוהב את השאלה. הנה מה שאני יודע:",
        ],
      };
      const pool = ftAcks[language] || ftAcks.en;
      acknowledgment = pool[Math.floor(Math.random() * pool.length)];
    }
  } else {
    acknowledgment = selectAcknowledgment(analysis, language);
  }
  
  // Generate answer that references the current stop
  const answer = generateStopReferencedAnswer(input, analysis);
  
  // Generate bridge back to narrative — group mode uses inclusive return
  let narrativeReconnection: string;
  if (socialMode === "group") {
    const groupReturns: Record<string, string[]> = {
      en: [
        "Good. Now, everyone — back to the main story.",
        "Thanks for the question. So, where was I? Right — everyone look here.",
        "Now that we've cleared that up — let me get back on track for the whole group.",
        "Alright, everyone back with me? Let's continue.",
      ],
      es: [
        "Bien. Ahora, todos — de vuelta a la historia principal.",
        "Gracias por la pregunta. ¿Dónde estaba? Sí — todos miren aquí.",
        "Ahora que aclaramos eso — déjenme retomar para todo el grupo.",
        "¿Todos conmigo? Sigamos.",
        "Buena pregunta. Ahora — de vuelta al tema para todos.",
        "Bien. Atención todos. Continuamos.",
      ],
      he: [
        "טוב. עכשיו, כולם — חזרה לסיפור המרכזי.",
        "תודה על השאלה. אז, איפה הייתי? נכון — כולם תסתכלו פה.",
        "עכשיו שזה ברור — תנו לי לחזור למסלול בשביל כל הקבוצה.",
        "כולם איתי? ממשיכים.",
      ],
    };
    const pool = groupReturns[language] || groupReturns.en;
    narrativeReconnection = pool[Math.floor(Math.random() * pool.length)];
  } else if (socialMode === "analytical") {
    const analyticalReturns: Record<string, string[]> = {
      en: [
        "Good. Resuming the analysis.",
        "Back to the evidence. Where were we —",
        "Right. Continuing with the technical assessment.",
        "Noted. Now — back to the data on this piece.",
      ],
      es: [
        "Bien. Reanudando el análisis.",
        "De vuelta a la evidencia.",
        "Continuando con la evaluación técnica.",
        "Anotado. Ahora — de vuelta a los datos sobre esta pieza.",
      ],
      he: [
        "טוב. חוזרים לניתוח.",
        "חזרה לראיות.",
        "ממשיכים עם ההערכה הטכנית.",
      ],
    };
    const pool = analyticalReturns[language] || analyticalReturns.en;
    narrativeReconnection = pool[Math.floor(Math.random() * pool.length)];
  } else if (socialMode === "visually_impaired") {
    const viReturns: Record<string, string[]> = {
      en: [
        "Good. Now let me get back to describing this piece.",
        "Alright — back to where we were. So, this piece —",
        "Thanks for asking. Now, let me continue with the description.",
        "Coming back to what we were exploring —",
        "Okay — let me pick up where I left off. So —",
      ],
      es: [
        "Bien. Ahora déjame volver a describir esta pieza.",
        "De acuerdo — de vuelta a donde estábamos.",
        "Gracias por preguntar. Déjame continuar con la descripción.",
        "Retomando lo que estábamos explorando —",
        "Bien — déjame continuar donde lo dejé.",
      ],
      he: [
        "טוב. עכשיו תנו לי לחזור לתיאור היצירה.",
        "בסדר — חזרה למקום שהיינו.",
        "תודה על השאלה. אני ממשיך עם התיאור.",
      ],
    };
    const pool = viReturns[language] || viReturns.en;
    narrativeReconnection = pool[Math.floor(Math.random() * pool.length)];
  } else if (socialMode === "decolonial") {
    const decolonialReturns: Record<string, string[]> = {
      en: [
        "Good question. Now, coming back to what we're looking at here...",
        "That connects directly to this next piece, actually.",
        "Let's hold that thought — it's going to come up again.",
        "Coming back to this room, and bringing that question with us...",
        "Thank you for raising that. Now — let me tell you the rest of this object's story.",
      ],
      es: [
        "Buena pregunta. Ahora, volviendo a lo que estamos viendo aquí...",
        "Eso conecta directamente con la siguiente pieza, en realidad.",
        "Guardemos ese pensamiento — va a volver a surgir.",
        "Regresando a esta sala, y llevando esa pregunta con nosotros...",
        "Gracias por mencionarlo. Ahora — déjame contarte el resto de la historia de este objeto.",
      ],
      he: [
        "שאלה טובה. עכשיו, חוזרים למה שאנחנו מסתכלים עליו כאן...",
        "זה מתחבר ישירות ליצירה הבאה, בעצם.",
        "בואו נחזיק את המחשבה הזו — היא תעלה שוב.",
      ],
    };
    const pool = decolonialReturns[language] || decolonialReturns.en;
    narrativeReconnection = pool[Math.floor(Math.random() * pool.length)];
  } else if (socialMode === "speed") {
    const speedReturns: Record<string, string[]> = {
      en: ["Moving on.", "Next.", "Let's keep going.", "Onward."],
      es: ["Continuamos.", "Siguiente.", "Vamos."],
      he: ["ממשיכים.", "הלאה.", "יאללה."],
    };
    const pool = speedReturns[language] || speedReturns.en;
    narrativeReconnection = pool[Math.floor(Math.random() * pool.length)];
  } else if (socialMode === "intellectual") {
    const intellectualReturns: Record<string, string[]> = {
      en: [
        "Good. Now, that question actually connects to what I was about to show you next.",
        "Let's fold that insight back into the tour. Coming back to this piece —",
        "That's going to come up again. For now, let me return to the thread we were building.",
        "Hold that thought — it's going to pay off in two stops. Now, back to where we were.",
        "That deepens what we were discussing. Let me continue with that added layer.",
      ],
      es: [
        "Bien. Esa pregunta conecta con lo que iba a mostrarles a continuación.",
        "Integremos esa idea al recorrido. Volviendo a esta pieza —",
        "Mantengamos esa idea — va a reaparecer. Ahora, volvamos.",
        "Guarden ese pensamiento — va a dar frutos en dos paradas. Ahora, de vuelta a donde estábamos.",
        "Eso profundiza lo que estábamos discutiendo. Déjame continuar con esa capa añadida.",
      ],
      he: [
        "טוב. השאלה הזו מתחברת למה שעמדתי להראות.",
        "בואו נשלב את התובנה הזו בחזרה לסיור.",
        "תחזיקו את המחשבה — היא תחזור. עכשיו, חזרה לאן שהיינו.",
      ],
    };
    const pool = intellectualReturns[language] || intellectualReturns.en;
    narrativeReconnection = pool[Math.floor(Math.random() * pool.length)];
  } else if (socialMode === "relaxed") {
    const relaxedReturns: Record<string, string[]> = {
      en: [
        "Alright. Want me to repeat anything? If not, let's carry on at our own pace.",
        "Good. If that was clear, let's go back to where we were. No rush.",
        "Okay. Let's gently continue. Remember, you can always ask me to say it again.",
        "No rush at all. Let's pick up where we left off. Just say 'again' if you need.",
        "I hope that helped. Let's go back now. We're in no hurry.",
      ],
      es: [
        "Bien. ¿Quieres que lo repita? Si no, sigamos a nuestro ritmo.",
        "De acuerdo. Volvamos a donde estábamos. Sin prisa.",
        "Sin prisa. Continuemos. Siempre puedes pedir que repita.",
        "No hay apuro. Retomemos donde lo dejamos. Solo di 'otra vez' si lo necesitas.",
        "Espero que haya servido. Volvamos. No hay prisa ninguna.",
      ],
      he: [
        "טוב. רוצה שאחזור? אם לא, בואו נמשיך בקצב שלנו.",
        "בסדר. חזרה למקום שהיינו. אין לחץ.",
        "אין לחץ. בואו נמשיך. תמיד אפשר לבקש שאחזור.",
      ],
    };
    const pool = relaxedReturns[language] || relaxedReturns.en;
    narrativeReconnection = pool[Math.floor(Math.random() * pool.length)];
  } else if (socialMode === "field_trip") {
    // FIX B6: Classroom-appropriate narrative return — re-gather attention
    const ftReturns: Record<string, string[]> = {
      en: [
        "Good question. Now — everyone back with me. Where were we?",
        "Alright, question answered. Eyes up. Let's keep going.",
        "Cool. Now, back to the main event. Everyone paying attention?",
        "Thanks for asking. Now — the rest of you need to hear this next part.",
        "Good. Back to the tour. This next bit is the important part.",
      ],
      es: [
        "Buena pregunta. Ahora — todos conmigo. ¿Dónde estábamos?",
        "Bien, pregunta respondida. Ojos arriba. Sigamos.",
        "Genial. Ahora, de vuelta a lo principal. ¿Todos prestando atención?",
      ],
      he: [
        "שאלה טובה. עכשיו — כולם איתי. איפה היינו?",
        "אוקיי, שאלה ענויה. עיניים למעלה. ממשיכים.",
        "מגניב. עכשיו, חזרה לעניין. כולם שמים לב?",
      ],
    };
    const pool = ftReturns[language] || ftReturns.en;
    narrativeReconnection = pool[Math.floor(Math.random() * pool.length)];
  } else {
    narrativeReconnection = selectNarrativeReconnection(analysis, language, narrativeContext);
  }
  
  // Combine all elements naturally
  const fullResponse = combineResponse(acknowledgment, answer, narrativeReconnection, language);
  
  return {
    acknowledgment,
    answer,
    narrativeReconnection,
    fullResponse,
    isStopRelevant: analysis.isStopRelevant,
    tone: analysis.tone,
  };
}

/**
 * Select an appropriate acknowledgment based on question type
 */
function selectAcknowledgment(
  analysis: ReturnType<typeof analyzeQuestion>,
  language: Language
): string {
  const acks = ACKNOWLEDGMENTS[language] || ACKNOWLEDGMENTS.en;
  
  let pool: string[];
  switch (analysis.type) {
    case "deeper":
      pool = acks.deepDive;
      break;
    case "simpler":
      pool = acks.clarification;
      break;
    case "personal":
    case "compare":
      pool = acks.curious;
      break;
    default:
      pool = acks.general;
  }
  
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Generate an answer that explicitly references the current stop
 */
function generateStopReferencedAnswer(
  input: LiveGuideQAInput,
  analysis: ReturnType<typeof analyzeQuestion>
): string {
  const { question, currentStop, language } = input;
  const stopTitle = currentStop.title;
  
  // For practical questions, don't force stop reference
  if (analysis.type === "practical") {
    return generatePracticalAnswer(question, language);
  }
  
  // Generate base answer content
  const baseAnswer = generateBaseAnswer(question, currentStop, analysis, language);
  
  // Wrap with stop reference
  const templates = STOP_REFERENCE_TEMPLATES[language] || STOP_REFERENCE_TEMPLATES.en;
  const template = templates[Math.floor(Math.random() * templates.length)];
  
  let answer = template
    .replace("{stopTitle}", stopTitle)
    .replace("{answer}", baseAnswer);

  // TRUST FIX (F7): Prepend uncertainty disclaimer for low-trust stops
  const isLowTrust = input.provenanceType === "general-context"
    || (input.confidenceLevel !== undefined && input.confidenceLevel < 0.6);
  if (isLowTrust) {
    const hedges: Record<string, string[]> = {
      en: [
        "I should be honest — I'm working from general knowledge here, not the museum's own records. ",
        "I want to be upfront — I'm less certain about the specifics of this piece. ",
        "A note of transparency — my answer is based on general art historical sources. ",
      ],
      es: [
        "Debo ser honesto — estoy trabajando con conocimiento general aquí. ",
      ],
      he: [
        "אני צריך להיות כנה — אני עובד מידע כללי כאן. ",
      ],
    };
    const pool = hedges[language] || hedges.en;
    answer = pool[Math.floor(Math.random() * pool.length)] + answer;
  }

  return answer;
}

/**
 * Generate the core answer content based on question type
 */
function generateBaseAnswer(
  question: string,
  currentStop: VisitPlanStop,
  analysis: ReturnType<typeof analyzeQuestion>,
  language: Language
): string {
  const context = currentStop.contextSpoken || currentStop.shortSpokenText || "";
  
  switch (analysis.type) {
    case "what":
      return generateWhatAnswer(currentStop, language);
    case "who":
      return generateWhoAnswer(currentStop, language);
    case "when":
      return generateWhenAnswer(currentStop, language);
    case "why":
      return generateWhyAnswer(currentStop, language);
    case "how":
      return generateHowAnswer(currentStop, language);
    case "deeper":
      return generateDeeperAnswer(currentStop, language);
    case "simpler":
      return generateSimplerAnswer(currentStop, language);
    case "personal":
      return generatePersonalAnswer(currentStop, language);
    case "compare":
      return generateCompareAnswer(currentStop, language);
    default:
      return generateGeneralAnswer(currentStop, question, language);
  }
}

// ============================================================================
// ANSWER TYPE GENERATORS
// ============================================================================

function generateWhatAnswer(stop: VisitPlanStop, language: Language): string {
  const context = stop.contextSpoken || stop.shortSpokenText || "";
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `what we're seeing is ${context}`,
      `this is essentially ${context}`,
      `let me explain what's happening here. ${context}`,
    ],
    es: [
      `lo que estamos viendo es ${context}`,
      `esto es esencialmente ${context}`,
      `déjame explicar lo que está pasando aquí. ${context}`,
    ],
    he: [
      `מה שאנחנו רואים זה ${context}`,
      `זה בעצם ${context}`,
      `תן לי להסביר מה קורה כאן. ${context}`,
    ],
  });
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateWhoAnswer(stop: VisitPlanStop, language: Language): string {
  const context = stop.contextSpoken || "";
  // Extract artist/creator info if available
  const hasArtist = context.toLowerCase().includes("by ") || context.toLowerCase().includes("created");
  
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: hasArtist 
      ? [`${context} The creator's hand is visible in every detail here.`]
      : ["the person behind this remains somewhat mysterious, which is part of what makes it fascinating. What we do know is the work itself speaks volumes."],
    es: hasArtist
      ? [`${context} La mano del creador es visible en cada detalle aquí.`]
      : ["la persona detrás de esto sigue siendo algo misteriosa, lo cual es parte de lo que lo hace fascinante."],
    he: hasArtist
      ? [`${context} יד היוצר נראית בכל פרט כאן.`]
      : ["האדם מאחורי זה נשאר קצת מסתורי, מה שמעניין בפני עצמו."],
  });
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateWhenAnswer(stop: VisitPlanStop, language: Language): string {
  const context = stop.contextSpoken || "";
  const hasDate = /\d{4}|century|siglo|מאה/.test(context);
  
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: hasDate
      ? [`${context} That timing is key to understanding what you're seeing.`]
      : ["the exact date isn't certain, but what matters more is what was happening in the world when this was made. It speaks to a particular moment in human experience."],
    es: hasDate
      ? [`${context} Ese momento es clave para entender lo que estás viendo.`]
      : ["la fecha exacta no es segura, pero lo que importa más es lo que estaba pasando en el mundo cuando esto fue hecho."],
    he: hasDate
      ? [`${context} התזמון הזה הוא מפתח להבנה של מה שאתם רואים.`]
      : ["התאריך המדויק לא ברור, אבל מה שחשוב יותר הוא מה שקרה בעולם כשזה נוצר."],
  });
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateWhyAnswer(stop: VisitPlanStop, language: Language): string {
  const context = stop.contextSpoken || "";
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `that's a great question. ${context} Based on what we know, one likely reason is the human desire to express something that words alone couldn't capture.`,
      `the 'why' is worth asking. ${context} The available evidence suggests it came from a combination of personal expression, cultural context, and the practical circumstances of the time.`,
    ],
    es: [
      `es una gran pregunta. ${context} Según lo que sabemos, una razón probable es el deseo humano de expresar algo que las palabras solas no podían captar.`,
      `vale la pena preguntar el 'por qué'. ${context} La evidencia disponible sugiere que vino de una combinación de expresión personal, contexto cultural y las circunstancias de la época.`,
    ],
    he: [
      `שאלה מצוינת. ${context} על סמך מה שידוע, סיבה סבירה היא הרצון האנושי לבטא משהו שמילים לבד לא יכלו ללכוד.`,
      `שווה לשאול למה. ${context} העדויות הזמינות מרמזות שזה בא משילוב של ביטוי אישי, הקשר תרבותי ונסיבות התקופה.`,
    ],
  });
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateHowAnswer(stop: VisitPlanStop, language: Language): string {
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      "the technique here is fascinating. If you look closely, you can see the marks of the process. Every choice — the materials, the method — tells us something about the maker's skill and intention.",
      "how it was made is part of the story. The hands that created this had years of practice. What you're seeing is the result of countless decisions, each one deliberate.",
    ],
    es: [
      "la técnica aquí es fascinante. Si miras de cerca, puedes ver las marcas del proceso. Cada elección — los materiales, el método — nos dice algo sobre la habilidad e intención del creador.",
      "cómo se hizo es parte de la historia. Las manos que crearon esto tenían años de práctica. Lo que estás viendo es el resultado de muchas decisiones, cada una deliberada.",
    ],
    he: [
      "הטכניקה כאן מרתקת. אם תסתכלו מקרוב, תראו את הסימנים של התהליך. כל בחירה — החומרים, השיטה — מספרת לנו משהו על המיומנות והכוונה של היוצר.",
      "איך זה נוצר זה חלק מהסיפור. הידיים שיצרו את זה עברו שנים של תרגול.",
    ],
  });
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateDeeperAnswer(stop: VisitPlanStop, language: Language): string {
  const context = stop.contextSpoken || stop.shortSpokenText || "";
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `let me share some more context. ${context} What scholars have explored is the broader picture — what was happening in the world, in the maker's circumstances, in the culture at the time. Context like that can change how we read a work.`,
      `there's more to this than first meets the eye. ${context} One reason it continues to resonate, according to art historians, is the layered meanings it carries — meanings that different eras have read differently.`,
    ],
    es: [
      `déjame compartir algo más de contexto. ${context} Lo que los estudiosos han explorado es el panorama más amplio — lo que pasaba en el mundo, en las circunstancias del creador, en la cultura de la época.`,
      `hay más de lo que parece a simple vista. ${context} Una razón por la que sigue resonando, según los historiadores del arte, son los significados en capas que contiene.`,
    ],
    he: [
      `תן לי לשתף עוד הקשר. ${context} מה שחוקרים בחנו הוא התמונה הרחבה — מה שקרה בעולם, בנסיבות של היוצר, בתרבות של התקופה.`,
      `יש כאן יותר ממה שנראה במבט ראשון. ${context} סיבה אחת שזה ממשיך להדהד, לפי היסטוריונים של אמנות, היא המשמעויות הרב-שכבתיות שזה נושא.`,
    ],
  });
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateSimplerAnswer(stop: VisitPlanStop, language: Language): string {
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      "let me put it simply: someone made this because they had something to say. And here we are, still listening. That's the whole story.",
      "in simple terms: this exists because a human being wanted to create something beautiful, meaningful, or important. That impulse connects us across time.",
    ],
    es: [
      "déjame ponerlo simple: alguien hizo esto porque tenía algo que decir. Y aquí estamos, todavía escuchando. Esa es toda la historia.",
      "en términos simples: esto existe porque un ser humano quiso crear algo hermoso, significativo o importante.",
    ],
    he: [
      "תן לי להגיד את זה פשוט: מישהו יצר את זה כי היה לו משהו להגיד. והנה אנחנו, עדיין מקשיבים. זה כל הסיפור.",
      "במילים פשוטות: זה קיים כי אדם רצה ליצור משהו יפה, משמעותי או חשוב.",
    ],
  });
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generatePersonalAnswer(stop: VisitPlanStop, language: Language): string {
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      "many visitors find themselves drawn to pieces like this — there's something direct about it. The intention feels clear, even without knowing the full story.",
      "this is the kind of work that tends to reward patience. Visitors who spend more time with it often notice new details each time.",
      "it's interesting — a lot of people are surprised by this one. It's not what they expect, and that reaction itself is worth paying attention to.",
    ],
    es: [
      "muchos visitantes se sienten atraídos por piezas como esta — hay algo directo en ella. La intención se siente clara, incluso sin conocer toda la historia.",
      "este es el tipo de trabajo que suele recompensar la paciencia. Los visitantes que pasan más tiempo con él a menudo notan nuevos detalles cada vez.",
      "es interesante — mucha gente se sorprende con esta pieza. No es lo que esperan, y esa reacción en sí vale la pena observar.",
    ],
    he: [
      "הרבה מבקרים מוצאים את עצמם נמשכים ליצירות כאלה — יש בה משהו ישיר. הכוונה מורגשת ברורה, גם בלי לדעת את כל הסיפור.",
      "זו עבודה שנוטה לתגמל סבלנות. מבקרים שמבלים איתה יותר זמן לעתים קרובות שמים לב לפרטים חדשים בכל פעם.",
      "מעניין — הרבה אנשים מופתעים מהיצירה הזו. היא לא מה שציפו, והתגובה הזו בפני עצמה שווה תשומת לב.",
    ],
  });
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateCompareAnswer(stop: VisitPlanStop, language: Language): string {
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      "that's an interesting comparison to make. What you're looking at here represents one approach, one moment in time. Other works might share themes, but the execution, the context — those are unique.",
      "comparing is a great way to understand. This piece has its own voice. When you see it alongside others, you start to understand what makes each one distinctive.",
    ],
    es: [
      "es una comparación interesante. Lo que estás viendo aquí representa un enfoque, un momento en el tiempo. Otras obras pueden compartir temas, pero la ejecución, el contexto — esos son únicos.",
      "comparar es una gran manera de entender. Esta pieza tiene su propia voz. Cuando la ves junto a otras, empiezas a entender qué hace especial a cada una.",
    ],
    he: [
      "זו השוואה מעניינת. מה שאתם רואים כאן מייצג גישה אחת, רגע אחד בזמן. עבודות אחרות אולי חולקות נושאים, אבל הביצוע, ההקשר — אלה ייחודיים.",
      "להשוות זו דרך מצוינת להבין. ליצירה הזו יש קול משלה.",
    ],
  });
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateGeneralAnswer(stop: VisitPlanStop, question: string, language: Language): string {
  const context = stop.contextSpoken || stop.shortSpokenText || "";
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `that's related to what we're seeing here. ${context} Does that help answer what you were wondering about?`,
      `let me connect that to what's in front of us. ${context} The details often tell the deeper story.`,
    ],
    es: [
      `eso está relacionado con lo que estamos viendo aquí. ${context} ¿Eso ayuda a responder lo que te preguntabas?`,
      `déjame conectar eso con lo que tenemos enfrente. ${context}`,
    ],
    he: [
      `זה קשור למה שאנחנו רואים כאן. ${context} זה עוזר לענות על מה שתהית?`,
      `תן לי לחבר את זה למה שמולנו. ${context}`,
    ],
  });
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generatePracticalAnswer(question: string, language: Language): string {
  // For practical questions, be helpful but brief
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      "I want to help with that, but I'm really here to talk about the art. The museum staff at the front desk can point you in the right direction for practical things.",
      "Good question! For that kind of thing, there should be signs nearby, or ask one of the museum staff. Now, back to what we were looking at...",
    ],
    es: [
      "Quiero ayudar con eso, pero realmente estoy aquí para hablar del arte. El personal del museo en la recepción puede orientarte para cosas prácticas.",
      "¡Buena pregunta! Para ese tipo de cosas, debería haber señales cerca, o pregunta al personal del museo.",
    ],
    he: [
      "אני רוצה לעזור עם זה, אבל אני באמת כאן לדבר על האמנות. צוות המוזיאון בדלפק יכול לכוון אתכם לדברים מעשיים.",
      "שאלה טובה! לדברים כאלה, צריכים להיות שלטים בסביבה, או תשאלו את צוות המוזיאון.",
    ],
  });
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Select appropriate narrative reconnection based on context
 */
function selectNarrativeReconnection(
  analysis: ReturnType<typeof analyzeQuestion>,
  language: Language,
  narrativeContext?: string
): string {
  const bridges = NARRATIVE_BRIDGES[language] || NARRATIVE_BRIDGES.en;
  
  // If question was related, use "related point" bridge
  if (analysis.isStopRelevant && analysis.requiresDeepAnswer) {
    const pool = bridges.relatedPoint;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  
  // If we have narrative context, use "continuing thought" bridge
  if (narrativeContext) {
    const pool = bridges.continuingThought;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  
  // Default: back to stop
  const pool = bridges.backToStop;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Combine all response elements into a natural flow
 */
function combineResponse(
  acknowledgment: string,
  answer: string,
  reconnection: string,
  language: Language
): string {
  // Natural pause markers
  const pause = "...";
  
  // Combine with appropriate pacing
  return `${acknowledgment} ${pause} ${answer} ${pause} ${reconnection}`;
}

// ============================================================================
// PROACTIVE Q&A — The guide ANTICIPATES questions
// ============================================================================

/**
 * Templates for proactive questions the guide weaves into narration.
 * These preempt what the visitor is likely wondering, making the
 * experience feel telepathic rather than one-directional.
 */
const PROACTIVE_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "You're probably wondering why {detail}. Most people are surprised.",
    "I know what you might be thinking — {detail}. It's a question worth asking.",
    "You might be asking yourself: {question}. Let me tell you.",
    "Here's the thing everyone wants to know but nobody asks: {detail}.",
    "I can see you looking at {detail}. There's a reason for that.",
    "If you're wondering {question} — you're not alone. Here's the answer.",
    "The most common question I get at this stop: {question}. Fair enough.",
    "Before you ask — yes, {detail}. I know. It surprises everyone.",
  ],
  es: [
    "Probablemente se preguntan por qué {detail}. La mayoría se sorprende.",
    "Sé lo que podrían estar pensando — {detail}. Es una pregunta válida.",
    "Quizás se estén preguntando: {question}. Déjenme contarles.",
    "Aquí está lo que todos quieren saber pero nadie pregunta: {detail}.",
    "Los veo mirando {detail}. Hay una razón para eso.",
    "Si se preguntan {question} — no son los únicos. Aquí la respuesta.",
    "La pregunta más común en esta parada: {question}. Justo.",
    "Antes de que pregunten — sí, {detail}. Lo sé. Sorprende a todos.",
  ],
  he: [
    "אתם כנראה תוהים למה {detail}. רוב האנשים מופתעים.",
    "אני יודע מה אתם חושבים — {detail}. זו שאלה ששווה לשאול.",
    "אולי אתם שואלים את עצמכם: {question}. תנו לי לספר.",
    "הנה הדבר שכולם רוצים לדעת אבל אף אחד לא שואל: {detail}.",
    "אני רואה שאתם מסתכלים על {detail}. יש סיבה לזה.",
    "אם אתם תוהים {question} — אתם לא לבד. הנה התשובה.",
    "השאלה הכי נפוצה בתחנה הזו: {question}. הוגן.",
    "לפני שתשאלו — כן, {detail}. אני יודע. זה מפתיע את כולם.",
  ],
});

/**
 * Common proactive topics by exhibit characteristics.
 * Maps exhibit features to likely visitor curiosities.
 */
const PROACTIVE_TRIGGERS: Record<string, { question: string; detail: string }[]> = {
  small_size: [
    { question: "why is it so small", detail: "the painting is so small" },
    { question: "why this is in a museum when it's tiny", detail: "something this small ended up behind glass" },
  ],
  large_size: [
    { question: "how they even got this in here", detail: "it's enormous" },
    { question: "how long this took to create", detail: "a piece this massive took years" },
  ],
  damaged: [
    { question: "what happened to it", detail: "this piece has visible damage" },
    { question: "why they didn't restore it", detail: "they left the damage visible" },
  ],
  controversial: [
    { question: "is this real", detail: "there's a question of authenticity" },
    { question: "why this is controversial", detail: "not everyone thinks this belongs here" },
  ],
  abstract: [
    { question: "what you're supposed to see in this", detail: "this doesn't look like anything" },
    { question: "why this is considered important", detail: "a child could do this — or could they" },
  ],
  portrait: [
    { question: "who this person was", detail: "this face has been staring back at visitors for centuries" },
    { question: "if they actually looked like that", detail: "portraitists were the Instagram filters of their day" },
  ],
};

export interface ProactiveQA {
  spokenText: string;
  triggerCategory: string;
  anticipatedQuestion: string;
}

/**
 * Generate a proactive Q&A moment for a stop.
 */
export function generateProactiveQA(
  currentStop: VisitPlanStop,
  language: Language,
): ProactiveQA | null {
  const category = detectProactiveTrigger(currentStop);
  if (!category) return null;

  const triggers = PROACTIVE_TRIGGERS[category];
  if (!triggers || triggers.length === 0) return null;

  const trigger = triggers[Math.floor(Math.random() * triggers.length)];
  const templates = PROACTIVE_TEMPLATES[language] || PROACTIVE_TEMPLATES.en;
  const template = templates[Math.floor(Math.random() * templates.length)];

  const spokenText = template
    .replace("{detail}", trigger.detail)
    .replace("{question}", trigger.question);

  return {
    spokenText,
    triggerCategory: category,
    anticipatedQuestion: trigger.question,
  };
}

function detectProactiveTrigger(stop: VisitPlanStop): string | null {
  const text = [stop.title, stop.shortSpokenText, stop.contextSpoken]
    .filter(Boolean).join(" ").toLowerCase();

  if (/\bsmall\b|\btiny\b|\bminiature\b/i.test(text)) return "small_size";
  if (/\benormous\b|\bmassive\b|\blarge-scale\b|\bmonumental\b/i.test(text)) return "large_size";
  if (/\bdamaged?\b|\bbroken\b|\bfragment\b|\bincomplete\b/i.test(text)) return "damaged";
  if (/\bcontrovers\b|\bdebate\b|\bdispute\b|\bfake\b|\bforgery\b/i.test(text)) return "controversial";
  if (/\babstract\b|\bnon-representational\b|\bminimalist\b/i.test(text)) return "abstract";
  if (/\bportrait\b|\bself-portrait\b|\bdepicts\b/i.test(text)) return "portrait";

  return null;
}

// ============================================================================
// FOLLOW-UP THREADING — Questions influence later stops
// ============================================================================

export interface QuestionThread {
  /** The original question */
  question: string;
  /** Topic category */
  topic: string;
  /** Stop where question was asked */
  askedAtStop: number;
  /** Keywords extracted from the question */
  keywords: string[];
  /** Whether this thread has been referenced again */
  referenced: boolean;
}

export interface QAThreadingState {
  threads: QuestionThread[];
  maxThreads: number;
}

export function createQAThreadingState(maxThreads: number = 5): QAThreadingState {
  return { threads: [], maxThreads };
}

/**
 * Record a question as a thread for future reference.
 */
export function recordQuestionThread(
  state: QAThreadingState,
  question: string,
  topic: string,
  stopIndex: number,
): QAThreadingState {
  const keywords = extractQuestionKeywords(question);
  const thread: QuestionThread = {
    question,
    topic,
    keywords,
    askedAtStop: stopIndex,
    referenced: false,
  };

  const threads = [...state.threads, thread];
  if (threads.length > state.maxThreads) {
    threads.shift();
  }

  return { ...state, threads };
}

/**
 * Check if a stop connects to a previous question thread.
 * If so, generate a callback reference.
 */
export function findThreadCallback(
  state: QAThreadingState,
  stopText: string,
  stopIndex: number,
  language: Language,
): { thread: QuestionThread; callbackScript: string } | null {
  const lowerText = stopText.toLowerCase();

  for (const thread of state.threads) {
    if (thread.referenced) continue;
    if (stopIndex - thread.askedAtStop < 2) continue;

    const matchingKeywords = thread.keywords.filter(kw =>
      lowerText.includes(kw.toLowerCase()),
    );

    if (matchingKeywords.length >= 1) {
      const callbacks = THREAD_CALLBACKS[language] || THREAD_CALLBACKS.en;
      const template = callbacks[Math.floor(Math.random() * callbacks.length)];
      const callbackScript = template
        .replace("{topic}", thread.topic)
        .replace("{question}", thread.question);

      thread.referenced = true;

      return { thread, callbackScript };
    }
  }

  return null;
}

const THREAD_CALLBACKS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Remember when you asked about {topic} earlier? Look at THIS. Completely different approach, same period.",
    "This connects to that question you asked about {topic}. See it?",
    "You asked about {topic} a few stops back. Well, here's another angle on that.",
    "Coming back to your question about {topic} — this piece is part of the answer.",
    "I've been waiting to show you this since you asked about {topic}.",
  ],
  es: [
    "¿Recuerdan cuando preguntaron sobre {topic}? Miren ESTO. Enfoque completamente diferente, mismo periodo.",
    "Esto conecta con su pregunta sobre {topic}. ¿Lo ven?",
    "Preguntaron sobre {topic} hace unas paradas. Bueno, aquí hay otro ángulo.",
    "Volviendo a su pregunta sobre {topic} — esta pieza es parte de la respuesta.",
    "Estuve esperando mostrarles esto desde que preguntaron sobre {topic}.",
  ],
  he: [
    "זוכרים כששאלתם על {topic} קודם? תסתכלו על זה. גישה אחרת לגמרי, אותה תקופה.",
    "זה מתחבר לשאלה שלכם על {topic}. רואים?",
    "שאלתם על {topic} כמה תחנות אחורה. ובכן, הנה זווית אחרת.",
    "חוזר לשאלה שלכם על {topic} — היצירה הזו חלק מהתשובה.",
    "חיכיתי להראות לכם את זה מאז ששאלתם על {topic}.",
  ],
});

function extractQuestionKeywords(question: string): string[] {
  const stopWords = new Set([
    "the", "a", "an", "is", "was", "were", "are", "be", "been",
    "this", "that", "it", "they", "them", "what", "how", "why",
    "who", "when", "where", "which", "do", "does", "did", "can",
    "could", "would", "should", "will", "have", "has", "had",
    "to", "of", "in", "for", "on", "with", "at", "by", "from",
    "about", "into", "so", "and", "but", "or", "if", "not", "no",
  ]);

  return question
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .split(/\s+/)
    .filter(w => w.length > 2 && !stopWords.has(w));
}

// ============================================================================
// GRACEFUL IGNORANCE — Admitting when the guide doesn't know
// ============================================================================

const IGNORANCE_ADMISSIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "That's a great question, and honestly, I'm not 100% sure. The scholarship is divided. What I can tell you is...",
    "I wish I had a definitive answer for that one. The truth is, experts disagree.",
    "Here's the honest answer: nobody knows for certain. And that's part of what makes it fascinating.",
    "I don't want to make something up. The real answer is: we're not sure. But here's what we do know...",
    "That's one of those questions where the honest answer is 'it's complicated.' Let me tell you why.",
    "I'd rather tell you I don't know than give you a confident wrong answer. Here's what the evidence suggests...",
  ],
  es: [
    "Es una gran pregunta, y honestamente, no estoy 100% seguro. Los expertos están divididos.",
    "Me gustaría tener una respuesta definitiva. La verdad es que los expertos no están de acuerdo.",
    "La respuesta honesta: nadie sabe con certeza. Y eso es parte de lo fascinante.",
    "No quiero inventar algo. La respuesta real: no estamos seguros. Pero esto es lo que sabemos...",
    "Es de esas preguntas donde la respuesta honesta es 'es complicado.' Déjenme explicar por qué.",
    "Prefiero decirles que no sé a darles una respuesta equivocada con confianza.",
  ],
  he: [
    "זו שאלה מצוינת, ובכנות, אני לא בטוח ב-100%. המחקר מחולק. מה שאני יכול לספר...",
    "הלוואי שהייתה לי תשובה סופית. האמת היא שהמומחים חלוקים.",
    "התשובה הכנה: אף אחד לא יודע בוודאות. וזה חלק ממה שעושה את זה מרתק.",
    "אני לא רוצה להמציא. התשובה האמיתית: אנחנו לא בטוחים. אבל הנה מה שכן ידוע...",
    "זו מהשאלות שהתשובה הכנה היא 'זה מסובך.' תנו לי להסביר למה.",
    "אני מעדיף להגיד שאני לא יודע מאשר לתת תשובה שגויה בביטחון.",
  ],
});

export interface UnansweredQuestion {
  question: string;
  stopIndex: number;
  timestamp: number;
}

export interface IgnoranceState {
  unansweredQuestions: UnansweredQuestion[];
}

export function createIgnoranceState(): IgnoranceState {
  return { unansweredQuestions: [] };
}

/**
 * Generate an honest "I don't know" response.
 * Used when confidence is too low to answer definitively.
 */
export function generateGracefulIgnorance(
  question: string,
  stopIndex: number,
  language: Language,
): { admission: string; state: UnansweredQuestion } {
  const pool = IGNORANCE_ADMISSIONS[language] || IGNORANCE_ADMISSIONS.en;
  const admission = pool[Math.floor(Math.random() * pool.length)];

  return {
    admission,
    state: { question, stopIndex, timestamp: Date.now() },
  };
}

/**
 * Record an unanswered question for potential post-tour follow-up.
 */
export function trackUnanswered(
  state: IgnoranceState,
  record: UnansweredQuestion,
): IgnoranceState {
  return {
    unansweredQuestions: [...state.unansweredQuestions, record],
  };
}

// ============================================================================
// VALIDATION
// ============================================================================

/**
 * Validate that a Q&A response meets all requirements
 */
export interface QAValidationResult {
  isValid: boolean;
  violations: string[];
  warnings: string[];
}

export function validateQAResponse(response: LiveGuideQAResponse): QAValidationResult {
  const violations: string[] = [];
  const warnings: string[] = [];
  
  // Check for chatbot-like language (forbidden)
  const chatbotPatterns = [
    /your question has been received/i,
    /i'm sorry, but/i,
    /as an ai/i,
    /i don't have access/i,
    /i cannot/i,
    /error processing/i,
    /please try again/i,
  ];
  
  const fullText = response.fullResponse.toLowerCase();
  for (const pattern of chatbotPatterns) {
    if (pattern.test(fullText)) {
      violations.push(
        "Q&A VIOLATION: Response sounds like a chatbot, not a live guide. " +
        "Use natural, human language."
      );
      break;
    }
  }
  
  // Check for missing acknowledgment
  if (!response.acknowledgment || response.acknowledgment.length < 5) {
    violations.push(
      "Q&A VIOLATION: Missing question acknowledgment. " +
      "Guide must acknowledge questions before answering."
    );
  }
  
  // Check for missing narrative reconnection
  if (!response.narrativeReconnection || response.narrativeReconnection.length < 10) {
    violations.push(
      "Q&A VIOLATION: Missing narrative reconnection. " +
      "Guide must bridge back to tour after answering."
    );
  }
  
  // Check for abrupt responses
  const wordCount = response.fullResponse.split(/\s+/).filter(w => w.length > 0).length;
  if (wordCount < 15) {
    warnings.push(
      "Q&A WARNING: Response is very brief. " +
      "Live guide answers should be conversational and complete."
    );
  }
  
  return {
    isValid: violations.length === 0,
    violations,
    warnings,
  };
}
