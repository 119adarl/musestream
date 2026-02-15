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

import type { Language } from "./i18n/languages";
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
const ACKNOWLEDGMENTS: Record<Language, {
  general: string[];
  curious: string[];
  clarification: string[];
  deepDive: string[];
}> = {
  en: {
    general: [
      "Oh, good question.",
      "I'm glad you asked that.",
      "Actually, that's something I love talking about.",
      "Ah, you noticed that too?",
      "That's exactly what I hoped someone would ask.",
      "You know, a lot of people wonder about that.",
    ],
    curious: [
      "Oh, that's a fun one to answer.",
      "I love that you're curious about that.",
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
      "Oh, you want to go deeper? I love it.",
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
};

// ============================================================================
// NARRATIVE RECONNECTIONS
// ============================================================================

/**
 * Ways to bridge back to the tour narrative after answering
 * These prevent abrupt returns and maintain flow
 */
const NARRATIVE_BRIDGES: Record<Language, {
  backToStop: string[];
  continuingThought: string[];
  relatedPoint: string[];
  movingOn: string[];
}> = {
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
};

// ============================================================================
// ANSWER TEMPLATES
// ============================================================================

/**
 * Templates for connecting answers to the current stop
 */
const STOP_REFERENCE_TEMPLATES: Record<Language, string[]> = {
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
};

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
        "Good. Let me answer that honestly, not defensively.",
        "That's a fair question. Let me give you what I know and be clear about what I don't.",
        "I'm glad you asked that. It's uncomfortable, and it should be.",
        "That question gets at something most museum tours skip over entirely.",
      ],
      es: [
        "Esa es exactamente el tipo de pregunta en torno a la cual está construido este recorrido.",
        "Bien. Déjame responder eso con honestidad, no a la defensiva.",
        "Es una pregunta justa. Déjame darte lo que sé y ser claro sobre lo que no sé.",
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
  } else if (socialMode === "relaxed") {
    const relaxedAcks: Record<string, string[]> = {
      en: [
        "That's a lovely question. Let me explain simply.",
        "Good question. Let me answer that clearly.",
        "I'm glad you asked. Here's the simple answer.",
        "Of course. Let me go over that for you.",
        "No problem. Let me explain that again, nice and slow.",
      ],
      es: [
        "Buena pregunta. Déjame explicar con calma.",
        "Me alegra que preguntes. Aquí va la respuesta sencilla.",
        "Claro. Déjame repasar eso para ti.",
      ],
      he: [
        "שאלה יפה. בוא אסביר בפשטות.",
        "שאלה טובה. הנה תשובה ברורה.",
        "שמח שאת/ה שואל/ת. בוא נעבור על זה.",
      ],
    };
    const pool = relaxedAcks[language] || relaxedAcks.en;
    acknowledgment = pool[Math.floor(Math.random() * pool.length)];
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
  } else if (socialMode === "relaxed") {
    const relaxedReturns: Record<string, string[]> = {
      en: [
        "Alright. Let's carry on at our own pace.",
        "Good. Now, back to where we were.",
        "Okay. Let's gently continue.",
        "No rush. Let's pick up where we left off.",
      ],
      es: [
        "Bien. Sigamos a nuestro ritmo.",
        "De acuerdo. Volvamos a donde estábamos.",
        "Sin prisa. Continuemos.",
      ],
      he: [
        "טוב. בואו נמשיך בקצב שלנו.",
        "בסדר. חזרה למקום שהיינו.",
        "אין לחץ. בואו נמשיך.",
      ],
    };
    const pool = relaxedReturns[language] || relaxedReturns.en;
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
  
  return template
    .replace("{stopTitle}", stopTitle)
    .replace("{answer}", baseAnswer);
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
  const templates: Record<Language, string[]> = {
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
  };
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateWhoAnswer(stop: VisitPlanStop, language: Language): string {
  const context = stop.contextSpoken || "";
  // Extract artist/creator info if available
  const hasArtist = context.toLowerCase().includes("by ") || context.toLowerCase().includes("created");
  
  const templates: Record<Language, string[]> = {
    en: hasArtist 
      ? [`${context} The creator's hand is visible in every detail here.`]
      : ["the person behind this remains somewhat mysterious, which is part of what makes it fascinating. What we do know is the work itself speaks volumes."],
    es: hasArtist
      ? [`${context} La mano del creador es visible en cada detalle aquí.`]
      : ["la persona detrás de esto sigue siendo algo misteriosa, lo cual es parte de lo que lo hace fascinante."],
    he: hasArtist
      ? [`${context} יד היוצר נראית בכל פרט כאן.`]
      : ["האדם מאחורי זה נשאר קצת מסתורי, מה שמעניין בפני עצמו."],
  };
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateWhenAnswer(stop: VisitPlanStop, language: Language): string {
  const context = stop.contextSpoken || "";
  const hasDate = /\d{4}|century|siglo|מאה/.test(context);
  
  const templates: Record<Language, string[]> = {
    en: hasDate
      ? [`${context} That timing is key to understanding what you're seeing.`]
      : ["the exact date isn't certain, but what matters more is what was happening in the world when this was made. It speaks to a particular moment in human experience."],
    es: hasDate
      ? [`${context} Ese momento es clave para entender lo que estás viendo.`]
      : ["la fecha exacta no es segura, pero lo que importa más es lo que estaba pasando en el mundo cuando esto fue hecho."],
    he: hasDate
      ? [`${context} התזמון הזה הוא מפתח להבנה של מה שאתם רואים.`]
      : ["התאריך המדויק לא ברור, אבל מה שחשוב יותר הוא מה שקרה בעולם כשזה נוצר."],
  };
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateWhyAnswer(stop: VisitPlanStop, language: Language): string {
  const context = stop.contextSpoken || "";
  const templates: Record<Language, string[]> = {
    en: [
      `the 'why' is really the heart of it. ${context} People don't create things like this without deep motivation.`,
      `great question. ${context} It comes down to human need — the need to express, to communicate, to leave something behind.`,
    ],
    es: [
      `el 'por qué' es realmente el corazón de esto. ${context} La gente no crea cosas así sin una motivación profunda.`,
      `excelente pregunta. ${context} Se reduce a la necesidad humana — la necesidad de expresar, comunicar, dejar algo.`,
    ],
    he: [
      `ה'למה' זה באמת הלב של העניין. ${context} אנשים לא יוצרים דברים כאלה בלי מוטיבציה עמוקה.`,
      `שאלה מצוינת. ${context} זה מגיע לצורך האנושי — הצורך לבטא, לתקשר, להשאיר משהו.`,
    ],
  };
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateHowAnswer(stop: VisitPlanStop, language: Language): string {
  const templates: Record<Language, string[]> = {
    en: [
      "the technique here is fascinating. If you look closely, you can see the marks of the process. Every choice — the materials, the method — tells us something about the maker's skill and intention.",
      "how it was made is part of the story. The hands that created this had years of practice. What you're seeing is the result of countless decisions, each one deliberate.",
    ],
    es: [
      "la técnica aquí es fascinante. Si miras de cerca, puedes ver las marcas del proceso. Cada elección — los materiales, el método — nos dice algo sobre la habilidad e intención del creador.",
      "cómo se hizo es parte de la historia. Las manos que crearon esto tenían años de práctica.",
    ],
    he: [
      "הטכניקה כאן מרתקת. אם תסתכלו מקרוב, תראו את הסימנים של התהליך. כל בחירה — החומרים, השיטה — מספרת לנו משהו על המיומנות והכוונה של היוצר.",
      "איך זה נוצר זה חלק מהסיפור. הידיים שיצרו את זה עברו שנים של תרגול.",
    ],
  };
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateDeeperAnswer(stop: VisitPlanStop, language: Language): string {
  const context = stop.contextSpoken || stop.shortSpokenText || "";
  const templates: Record<Language, string[]> = {
    en: [
      `let me go deeper. ${context} But there's more beneath the surface. The real story is about the tensions — what was happening in the world, in the artist's life, in the culture. Nothing exists in isolation.`,
      `you want the deeper story? Here it is. ${context} But what really matters is why this still moves people centuries later. That's not about facts — that's about human truth.`,
    ],
    es: [
      `déjame profundizar. ${context} Pero hay más bajo la superficie. La historia real es sobre las tensiones — lo que pasaba en el mundo, en la vida del artista, en la cultura.`,
      `¿quieres la historia más profunda? Aquí está. ${context} Pero lo que realmente importa es por qué esto sigue moviendo a la gente siglos después.`,
    ],
    he: [
      `תן לי להעמיק. ${context} אבל יש עוד מתחת לפני השטח. הסיפור האמיתי הוא על המתחים — מה שקרה בעולם, בחיי האמן, בתרבות.`,
      `אתם רוצים את הסיפור העמוק יותר? הנה הוא. ${context} אבל מה שבאמת חשוב הוא למה זה עדיין מרגש אנשים מאות שנים אחר כך.`,
    ],
  };
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateSimplerAnswer(stop: VisitPlanStop, language: Language): string {
  const templates: Record<Language, string[]> = {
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
  };
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generatePersonalAnswer(stop: VisitPlanStop, language: Language): string {
  const templates: Record<Language, string[]> = {
    en: [
      "personally? I find myself drawn to pieces like this because they're honest. You can feel the intention behind them. There's no pretense here.",
      "what do I think? I think this is the kind of work that rewards patience. The more time you spend with it, the more it gives back.",
      "honestly, I love showing people this one. There's something about it that catches people off guard. It's not what you expect, and that's the point.",
    ],
    es: [
      "¿personalmente? Me atraen piezas como esta porque son honestas. Puedes sentir la intención detrás de ellas.",
      "¿qué pienso? Creo que este es el tipo de trabajo que recompensa la paciencia. Cuanto más tiempo pasas con él, más te da.",
    ],
    he: [
      "אישית? אני מוצא את עצמי נמשך ליצירות כאלה כי הן כנות. אתה יכול להרגיש את הכוונה מאחוריהן.",
      "מה אני חושב? אני חושב שזו עבודה שמתגמלת סבלנות. ככל שמבלים איתה יותר זמן, היא נותנת יותר.",
    ],
  };
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateCompareAnswer(stop: VisitPlanStop, language: Language): string {
  const templates: Record<Language, string[]> = {
    en: [
      "that's an interesting comparison to make. What you're looking at here represents one approach, one moment in time. Other works might share themes, but the execution, the context — those are unique.",
      "comparing is a great way to understand. This piece has its own voice. When you see it alongside others, you start to understand what makes each one distinctive.",
    ],
    es: [
      "es una comparación interesante. Lo que estás viendo aquí representa un enfoque, un momento en el tiempo. Otras obras pueden compartir temas, pero la ejecución, el contexto — esos son únicos.",
      "comparar es una gran manera de entender. Esta pieza tiene su propia voz.",
    ],
    he: [
      "זו השוואה מעניינת. מה שאתם רואים כאן מייצג גישה אחת, רגע אחד בזמן. עבודות אחרות אולי חולקות נושאים, אבל הביצוע, ההקשר — אלה ייחודיים.",
      "להשוות זו דרך מצוינת להבין. ליצירה הזו יש קול משלה.",
    ],
  };
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateGeneralAnswer(stop: VisitPlanStop, question: string, language: Language): string {
  const context = stop.contextSpoken || stop.shortSpokenText || "";
  const templates: Record<Language, string[]> = {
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
  };
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generatePracticalAnswer(question: string, language: Language): string {
  // For practical questions, be helpful but brief
  const templates: Record<Language, string[]> = {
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
  };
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
