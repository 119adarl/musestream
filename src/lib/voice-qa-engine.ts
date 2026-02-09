/**
 * =============================================================================
 * VOICE Q&A ENGINE — Interruptible narration with context-aware answers
 * =============================================================================
 *
 * When a visitor speaks a question mid-narration, the guide must:
 *   1. PAUSE instantly — no trampling over the visitor
 *   2. CLASSIFY the question (about this object? navigation? tangent?)
 *   3. ASSEMBLE context (what was the guide saying? what stop? what phase?)
 *   4. SHAPE the answer in the guide's natural voice (not a search result)
 *   5. BRIDGE back into the narrative seamlessly
 *
 * The story must never feel broken. The Q&A is a conversation *within*
 * the tour, not a separate mode.
 *
 * DESIGN RULES:
 *   1. Answer in the guide's voice, not a database dump
 *   2. Keep answers concise (2-4 sentences) unless the visitor asks to go deeper
 *   3. Always reconnect to the narrative ("Now, as I was showing you…")
 *   4. Track follow-ups — a second question deepens, not repeats
 *   5. Report to pacing engine so future stops adapt
 */

import type { Language } from "./i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** What the visitor is asking about */
export type QuestionCategory =
  | "current-object"   // About the artwork/exhibit they're currently at
  | "technique"        // About artistic technique, materials, process
  | "historical"       // About the time period, historical events
  | "artist"           // About the artist's life, other works
  | "comparison"       // "How does this compare to…?"
  | "navigation"       // "Where is the bathroom?" / "How do I get to…?"
  | "personal"         // "What's your favourite piece?"
  | "deeper"           // "Tell me more" / "Go deeper"
  | "simpler"          // "Can you say that more simply?"
  | "general"          // Everything else
  | "repeat";          // "Can you say that again?"

/** The narrative context at the moment of interruption */
export interface InterruptionContext {
  /** What the guide was saying (the last spoken segment) */
  lastSpokenText: string;
  /** How far into the segment narration had progressed (0-1) */
  narrationProgress: number;
  /** Current stop index */
  stopIndex: number;
  /** Total stops */
  totalStops: number;
  /** Current stop title */
  stopTitle: string;
  /** Current stop's full context (rich content) */
  stopContext: string;
  /** The artist/creator if known */
  stopArtist?: string;
  /** The date/period if known */
  stopDate?: string;
  /** Narrative phase at the time of interruption */
  narrativePhase?: "orientation" | "rising" | "climax" | "reflection";
  /** The emotional tone of the current segment */
  emotionalTone?: string;
  /** Previous Q&A in this session (for follow-up awareness) */
  conversationHistory: QATurn[];
}

/** A single Q&A exchange */
export interface QATurn {
  question: string;
  answer: string;
  category: QuestionCategory;
  timestamp: number;
}

/** The engine's output after processing a question */
export interface QAResponse {
  /** Classified category */
  category: QuestionCategory;
  /** Whether this is a follow-up to a previous question */
  isFollowUp: boolean;
  /** The depth of the follow-up chain (0 = first question) */
  followUpDepth: number;
  /** Acknowledgment phrase ("Great question.", "Ah, good eye.") */
  acknowledgment: string;
  /** Contextual bridge BEFORE the answer ("You're asking about the technique here…") */
  contextBridge: string;
  /** The core answer text (to be sent to /api/qa or generated locally) */
  answerPromptContext: string;
  /** Narrative reconnection phrase for AFTER the answer ("Now, back to what makes this special…") */
  narrativeReconnection: string;
  /** Whether the guide should offer to go deeper */
  offerDeeper: boolean;
  /** Deeper offer phrase if applicable */
  deeperOffer: string | null;
  /** Signals to emit to the pacing engine */
  pacingSignals: ("question-asked" | "deeper-requested")[];
  /** Maximum answer length hint (words) */
  maxAnswerWords: number;
}

/** Configuration for the QA session */
export interface QASessionConfig {
  language: Language;
  /** Max follow-up depth before suggesting "let's continue the tour" */
  maxFollowUpDepth: number;
  /** Whether to auto-offer deeper content */
  autoOfferDeeper: boolean;
}

const DEFAULT_SESSION_CONFIG: QASessionConfig = {
  language: "en",
  maxFollowUpDepth: 3,
  autoOfferDeeper: true,
};

// =============================================================================
// QUESTION CLASSIFICATION
// =============================================================================

interface ClassificationRule {
  category: QuestionCategory;
  patterns: RegExp[];
  /** Additional patterns for non-English */
  patternsEs?: RegExp[];
  patternsHe?: RegExp[];
}

const CLASSIFICATION_RULES: ClassificationRule[] = [
  {
    category: "repeat",
    patterns: [
      /say that again/i, /repeat/i, /one more time/i, /what did you say/i,
      /didn'?t catch/i, /missed that/i, /come again/i, /pardon/i,
    ],
    patternsEs: [/repite/i, /otra vez/i, /no escuché/i, /¿qué dijiste/i],
    patternsHe: [/תגיד שוב/i, /תחזור/i, /לא שמעתי/i],
  },
  {
    category: "deeper",
    patterns: [
      /tell me more/i, /go deeper/i, /more about/i, /elaborate/i,
      /more detail/i, /what else/i, /keep going/i, /continue/i,
      /and then/i, /more on/i, /expand on/i,
    ],
    patternsEs: [/cuéntame más/i, /más sobre/i, /profundiza/i, /más detalle/i],
    patternsHe: [/ספר עוד/i, /תעמיק/i, /עוד על/i, /יותר פרטים/i],
  },
  {
    category: "simpler",
    patterns: [
      /simpl/i, /easier/i, /plain/i, /dumb.*down/i,
      /for a kid/i, /eli5/i, /in basic/i, /less technical/i,
    ],
    patternsEs: [/más simple/i, /más fácil/i, /explica.*simple/i],
    patternsHe: [/יותר פשוט/i, /בקלות/i, /תסביר.*פשוט/i],
  },
  {
    category: "navigation",
    patterns: [
      /where is/i, /how do i get/i, /bathroom/i, /restroom/i,
      /exit/i, /cafe/i, /gift shop/i, /coat check/i,
      /elevator/i, /stairs/i, /floor/i, /gallery\s*\d/i,
      /how far/i, /which way/i, /directions/i,
    ],
    patternsEs: [/dónde está/i, /cómo llego/i, /baño/i, /salida/i, /café/i, /tienda/i],
    patternsHe: [/איפה/i, /איך מגיעים/i, /שירותים/i, /יציאה/i, /קפה/i],
  },
  {
    category: "technique",
    patterns: [
      /how.*made/i, /technique/i, /method/i, /paint.*with/i,
      /material/i, /medium/i, /brush/i, /carv/i, /sculpt/i,
      /process/i, /how.*creat/i, /how.*paint/i, /canvas/i,
      /oil\s+on/i, /bronze/i, /marble/i, /how did (he|she|they) (make|do|create)/i,
    ],
    patternsEs: [/técnica/i, /método/i, /material/i, /cómo.*hizo/i, /cómo.*creó/i],
    patternsHe: [/טכניקה/i, /חומר/i, /איך.*עשה/i, /איך.*יצר/i],
  },
  {
    category: "artist",
    patterns: [
      /who (was|is) (the artist|he|she|they)/i, /artist'?s? life/i,
      /other (works|paintings|pieces)/i, /born/i, /die[d]?/i,
      /where.*from/i, /trained/i, /students/i, /influence/i,
      /famous for/i, /known for/i, /biography/i,
    ],
    patternsEs: [/quién (fue|es)/i, /vida del artista/i, /otras obras/i, /nació/i, /murió/i],
    patternsHe: [/מי (היה|הוא|היא)/i, /חיי האמן/i, /יצירות אחרות/i, /נולד/i],
  },
  {
    category: "historical",
    patterns: [
      /what.*happening/i, /at that time/i, /era/i, /century/i,
      /period/i, /history/i, /war/i, /revolution/i,
      /political/i, /social/i, /movement/i, /what year/i,
      /when was/i, /context/i,
    ],
    patternsEs: [/qué.*pasaba/i, /en esa época/i, /historia/i, /siglo/i, /período/i],
    patternsHe: [/מה.*קרה/i, /באותה תקופה/i, /היסטוריה/i, /מאה/i, /תקופה/i],
  },
  {
    category: "comparison",
    patterns: [
      /compar/i, /differ/i, /similar/i, /like.*other/i,
      /versus/i, /vs\.?/i, /remind.*of/i, /looks like/i,
      /related to/i, /connection.*between/i,
    ],
    patternsEs: [/compar/i, /diferent/i, /similar/i, /relacion/i],
    patternsHe: [/השוואה/i, /שונה/i, /דומה/i, /קשר.*בין/i],
  },
  {
    category: "personal",
    patterns: [
      /your (fav|opinion|thought)/i, /do you (like|think|prefer)/i,
      /what.*you think/i, /recommend/i, /best.*museum/i,
      /must.*see/i, /favourite/i, /favorite/i,
    ],
    patternsEs: [/tu (favorit|opinión)/i, /qué (piensas|opinas)/i, /recomiendas/i],
    patternsHe: [/(האהוב|דעתך)/i, /מה אתה חושב/i, /ממליץ/i],
  },
];

/**
 * Classify a question into a category.
 */
export function classifyQuestion(
  question: string,
  language: Language = "en",
  context?: InterruptionContext,
): QuestionCategory {
  const q = question.trim();

  // Check each classification rule
  for (const rule of CLASSIFICATION_RULES) {
    const patterns = [
      ...rule.patterns,
      ...(language === "es" ? (rule.patternsEs ?? []) : []),
      ...(language === "he" ? (rule.patternsHe ?? []) : []),
    ];
    for (const pattern of patterns) {
      if (pattern.test(q)) {
        return rule.category;
      }
    }
  }

  // If the question mentions the current stop title or artist → current-object
  if (context) {
    const lq = q.toLowerCase();
    if (context.stopTitle && lq.includes(context.stopTitle.toLowerCase())) {
      return "current-object";
    }
    if (context.stopArtist && lq.includes(context.stopArtist.toLowerCase())) {
      return "artist";
    }
  }

  // Default: if it's a question (ends with ?) about nothing specific → current-object
  // (because the visitor is likely asking about what they're looking at)
  if (q.endsWith("?") && context?.stopTitle) {
    return "current-object";
  }

  return "general";
}

// =============================================================================
// ACKNOWLEDGMENT PHRASES
// =============================================================================

const ACKNOWLEDGMENTS: Record<Language, Record<QuestionCategory, string[]>> = {
  en: {
    "current-object": [
      "Great question.",
      "Good eye.",
      "I was hoping you'd ask about that.",
      "Ah, that's worth talking about.",
    ],
    technique: [
      "Now that's a connoisseur's question.",
      "The technique here is fascinating.",
      "Good instinct — the process matters.",
    ],
    historical: [
      "Good question — context is everything.",
      "Let me put this in perspective.",
      "The history here is important.",
    ],
    artist: [
      "The artist's story is worth knowing.",
      "There's a lot to say about them.",
      "Ah, the person behind the work.",
    ],
    comparison: [
      "I love that you noticed a connection.",
      "Sharp eye — let me compare.",
      "That's exactly the kind of thing a guide notices.",
    ],
    navigation: [
      "Sure, let me help with that.",
      "No problem.",
      "Of course.",
    ],
    personal: [
      "I appreciate you asking.",
      "If I may share my perspective…",
      "That's a fun one.",
    ],
    deeper: [
      "I was hoping you'd say that.",
      "There's definitely more to this.",
      "Let me go deeper.",
    ],
    simpler: [
      "Of course — let me simplify.",
      "Sure, in plain terms…",
      "No jargon, I promise.",
    ],
    general: [
      "Good question.",
      "Let me think about that.",
      "Interesting — here's what I know.",
    ],
    repeat: [
      "Of course, let me say that again.",
      "No problem.",
      "Sure thing.",
    ],
  },
  es: {
    "current-object": ["Buena pregunta.", "Buen ojo.", "Esperaba que preguntaras eso."],
    technique: ["Esa es una pregunta de conocedor.", "La técnica aquí es fascinante."],
    historical: ["Buena pregunta — el contexto lo es todo.", "Déjame ponerlo en perspectiva."],
    artist: ["La historia del artista vale la pena.", "Hay mucho que decir."],
    comparison: ["Me encanta que notaras esa conexión.", "Buen ojo."],
    navigation: ["Claro, déjame ayudarte.", "Sin problema."],
    personal: ["Aprecio que preguntes.", "Si me permites compartir mi perspectiva…"],
    deeper: ["Esperaba que dijeras eso.", "Hay más sobre esto."],
    simpler: ["Claro — déjame simplificar.", "Sin jerga, lo prometo."],
    general: ["Buena pregunta.", "Déjame pensar en eso."],
    repeat: ["Claro, déjame repetir.", "Sin problema."],
  },
  he: {
    "current-object": ["שאלה טובה.", "עין טובה.", "קיוויתי שתשאלו על זה."],
    technique: ["זו שאלה של מכיר.", "הטכניקה כאן מרתקת."],
    historical: ["שאלה טובה — ההקשר חשוב.", "תנו לי לשים את זה בפרספקטיבה."],
    artist: ["סיפור האמן שווה הכרה.", "יש הרבה מה לספר."],
    comparison: ["אני אוהב שהבחנת בקשר.", "עין חדה."],
    navigation: ["בטח, תנו לי לעזור.", "אין בעיה."],
    personal: ["מעריך את השאלה.", "אם תרשו לי לשתף…"],
    deeper: ["קיוויתי שתגידו את זה.", "יש עוד."],
    simpler: ["בטח — אפשט.", "בלי ז׳רגון, מבטיח."],
    general: ["שאלה טובה.", "תנו לי לחשוב על זה."],
    repeat: ["בטח, תנו לי לחזור.", "אין בעיה."],
  },
};

// =============================================================================
// NARRATIVE RECONNECTION PHRASES
// =============================================================================

interface ReconnectionPhrase {
  /** When to use this phrase */
  condition: (ctx: InterruptionContext, category: QuestionCategory) => boolean;
  phrases: Record<Language, string[]>;
}

const RECONNECTION_STRATEGIES: ReconnectionPhrase[] = [
  {
    // Short detour — reconnect to where we were
    condition: (ctx) => ctx.narrationProgress < 0.5,
    phrases: {
      en: [
        "Now, back to what I was showing you…",
        "Alright, where were we? Right —",
        "Good. Now let me continue…",
        "Now, picking up where we left off…",
      ],
      es: [
        "Ahora, volvamos a lo que te mostraba…",
        "Bien, ¿dónde estábamos? Ah sí —",
        "Bueno, déjame continuar…",
      ],
      he: [
        "עכשיו, בואו נחזור למה שהראיתי…",
        "טוב, איפה היינו? נכון —",
        "טוב, תנו לי להמשיך…",
      ],
    },
  },
  {
    // Near the end — wrap up gracefully
    condition: (ctx) => ctx.narrationProgress >= 0.8,
    phrases: {
      en: [
        "We were almost done with this one. Let me finish the thought —",
        "Just one more thing about this piece —",
        "To wrap up what I was saying —",
      ],
      es: [
        "Casi terminábamos con esta. Déjame terminar la idea —",
        "Solo una cosa más sobre esta pieza —",
      ],
      he: [
        "כמעט סיימנו עם זה. תנו לי לסיים את המחשבה —",
        "עוד דבר אחד על היצירה הזו —",
      ],
    },
  },
  {
    // Question was related to the object → weave the answer INTO the narrative
    condition: (_, cat) =>
      cat === "current-object" || cat === "technique" || cat === "artist",
    phrases: {
      en: [
        "That's actually connected to what I was about to say —",
        "And that ties right into the story —",
        "Which brings us back to the key point —",
        "That's part of what makes this piece special. As I was saying —",
      ],
      es: [
        "Eso está conectado con lo que iba a decir —",
        "Y eso se conecta directamente con la historia —",
      ],
      he: [
        "זה בעצם קשור למה שעמדתי לומר —",
        "וזה מתחבר ישירות לסיפור —",
      ],
    },
  },
  {
    // Default
    condition: () => true,
    phrases: {
      en: [
        "Now, as I was saying…",
        "Alright, let me get back to the tour…",
        "Good question. Now, where were we?",
      ],
      es: [
        "Ahora, como decía…",
        "Bien, volvamos al recorrido…",
      ],
      he: [
        "עכשיו, כמו שאמרתי…",
        "טוב, נחזור לסיור…",
      ],
    },
  },
];

// =============================================================================
// DEEPER OFFERS
// =============================================================================

const DEEPER_OFFERS: Record<Language, string[]> = {
  en: [
    "Want to know more about this?",
    "There's a deeper story here if you're curious.",
    "I could keep going — interested?",
    "There's more to this one. Shall I continue?",
  ],
  es: [
    "¿Quieres saber más sobre esto?",
    "Hay una historia más profunda si tienes curiosidad.",
    "Podría seguir — ¿te interesa?",
  ],
  he: [
    "רוצים לדעת עוד?",
    "יש סיפור עמוק יותר אם אתם סקרנים.",
    "אני יכול להמשיך — מעוניינים?",
  ],
};

// =============================================================================
// TOO MANY FOLLOW-UPS
// =============================================================================

const TOO_DEEP_PHRASES: Record<Language, string[]> = {
  en: [
    "I love your curiosity! Let's save the rest for later and keep exploring.",
    "We could talk about this all day — but there's more to see. Shall we move on?",
    "Great questions. Let's carry that curiosity to the next stop.",
  ],
  es: [
    "¡Me encanta tu curiosidad! Guardemos el resto para después y sigamos explorando.",
    "Podríamos hablar de esto todo el día — pero hay más que ver. ¿Seguimos?",
  ],
  he: [
    "אני אוהב את הסקרנות! בואו נשמור את השאר ונמשיך לחקור.",
    "אפשר לדבר על זה כל היום — אבל יש עוד מה לראות. נמשיך?",
  ],
};

// =============================================================================
// VOICE Q&A ENGINE
// =============================================================================

export class VoiceQAEngine {
  private config: QASessionConfig;
  private turns: QATurn[] = [];
  private consecutiveQuestionsAtStop: number = 0;
  private currentStopIndex: number = -1;

  constructor(config: Partial<QASessionConfig> = {}) {
    this.config = { ...DEFAULT_SESSION_CONFIG, ...config };
  }

  // ─── Main entry: process a question ──────────────────────────────────

  /**
   * Process a visitor's spoken question.
   *
   * Call this AFTER pausing narration. It returns everything needed
   * to answer the question and reconnect to the tour narrative.
   */
  processQuestion(
    question: string,
    context: InterruptionContext,
  ): QAResponse {
    const lang = this.config.language;
    const q = question.trim();

    // Track consecutive questions at this stop
    if (context.stopIndex !== this.currentStopIndex) {
      this.consecutiveQuestionsAtStop = 0;
      this.currentStopIndex = context.stopIndex;
    }
    this.consecutiveQuestionsAtStop++;

    // 1. Classify
    const category = classifyQuestion(q, lang, context);

    // 2. Determine follow-up status
    const recentTurns = context.conversationHistory;
    const isFollowUp = recentTurns.length > 0 &&
      Date.now() - (recentTurns[recentTurns.length - 1]?.timestamp ?? 0) < 120_000;
    const followUpDepth = isFollowUp ? recentTurns.length : 0;

    // 3. Check if we've gone too deep
    if (followUpDepth >= this.config.maxFollowUpDepth) {
      const tooDeep = randomChoice(
        TOO_DEEP_PHRASES[lang] || TOO_DEEP_PHRASES.en,
      );
      return {
        category,
        isFollowUp: true,
        followUpDepth,
        acknowledgment: "",
        contextBridge: "",
        answerPromptContext: tooDeep,
        narrativeReconnection: "",
        offerDeeper: false,
        deeperOffer: null,
        pacingSignals: ["question-asked"],
        maxAnswerWords: 30,
      };
    }

    // 4. Acknowledgment
    const ackPhrases = ACKNOWLEDGMENTS[lang]?.[category]
      || ACKNOWLEDGMENTS.en[category]
      || ACKNOWLEDGMENTS.en.general;
    const acknowledgment = randomChoice(ackPhrases);

    // 5. Context bridge (helps the answer feel grounded)
    const contextBridge = this.buildContextBridge(category, context, lang);

    // 6. Answer prompt context (rich context for the API to use)
    const answerPromptContext = this.assembleAnswerContext(
      q, category, context, followUpDepth,
    );

    // 7. Narrative reconnection
    const narrativeReconnection = this.buildNarrativeReconnection(
      context, category, lang,
    );

    // 8. Deeper offer?
    const shouldOfferDeeper = this.config.autoOfferDeeper &&
      !isFollowUp &&
      category !== "navigation" &&
      category !== "repeat" &&
      category !== "simpler" &&
      this.consecutiveQuestionsAtStop < 3;

    const deeperOffer = shouldOfferDeeper
      ? randomChoice(DEEPER_OFFERS[lang] || DEEPER_OFFERS.en)
      : null;

    // 9. Pacing signals
    const pacingSignals: QAResponse["pacingSignals"] = ["question-asked"];
    if (category === "deeper" || category === "technique" || category === "historical") {
      pacingSignals.push("deeper-requested");
    }

    // 10. Max answer length depends on category
    const maxAnswerWords = this.getMaxAnswerWords(category, followUpDepth);

    return {
      category,
      isFollowUp,
      followUpDepth,
      acknowledgment,
      contextBridge,
      answerPromptContext,
      narrativeReconnection,
      offerDeeper: shouldOfferDeeper,
      deeperOffer,
      pacingSignals,
      maxAnswerWords,
    };
  }

  /**
   * Record a completed Q&A turn (after the answer has been spoken).
   */
  recordTurn(question: string, answer: string, category: QuestionCategory): void {
    this.turns.push({
      question,
      answer,
      category,
      timestamp: Date.now(),
    });
  }

  /**
   * Handle a "repeat" request — returns the last spoken text.
   */
  handleRepeat(context: InterruptionContext): string {
    return context.lastSpokenText;
  }

  // ─── Internal helpers ────────────────────────────────────────────────

  private buildContextBridge(
    category: QuestionCategory,
    context: InterruptionContext,
    language: Language,
  ): string {
    // For navigation questions, no bridge needed
    if (category === "navigation") return "";
    if (category === "repeat") return "";
    if (category === "simpler") return "";

    // If asking about the current object, reference it
    if (category === "current-object" || category === "technique") {
      const title = context.stopTitle;
      const bridges: Record<Language, string[]> = {
        en: [
          `You're asking about "${title}" —`,
          `Regarding this piece —`,
          `About what we're looking at —`,
        ],
        es: [
          `Preguntas sobre "${title}" —`,
          `Sobre esta pieza —`,
        ],
        he: [
          `שואלים על "${title}" —`,
          `לגבי היצירה הזו —`,
        ],
      };
      return randomChoice(bridges[language] || bridges.en);
    }

    // Artist questions
    if (category === "artist" && context.stopArtist) {
      const artist = context.stopArtist;
      const bridges: Record<Language, string[]> = {
        en: [`About ${artist} —`, `Regarding the artist —`],
        es: [`Sobre ${artist} —`, `Sobre el artista —`],
        he: [`על ${artist} —`, `על האמן —`],
      };
      return randomChoice(bridges[language] || bridges.en);
    }

    return "";
  }

  private assembleAnswerContext(
    question: string,
    category: QuestionCategory,
    context: InterruptionContext,
    followUpDepth: number,
  ): string {
    const parts: string[] = [];

    // The question itself
    parts.push(`QUESTION: ${question}`);

    // Current object info
    parts.push(`CURRENT OBJECT: "${context.stopTitle}"`);
    if (context.stopArtist) parts.push(`ARTIST: ${context.stopArtist}`);
    if (context.stopDate) parts.push(`DATE: ${context.stopDate}`);

    // Full context of the stop
    if (context.stopContext) {
      parts.push(`STOP CONTEXT: ${context.stopContext}`);
    }

    // What the guide was saying when interrupted
    if (context.lastSpokenText) {
      parts.push(`GUIDE WAS SAYING: "${context.lastSpokenText.slice(0, 200)}"`);
    }

    // Narrative phase
    if (context.narrativePhase) {
      parts.push(`NARRATIVE PHASE: ${context.narrativePhase}`);
    }

    // Follow-up awareness
    if (followUpDepth > 0) {
      const prevTurns = context.conversationHistory.slice(-2);
      parts.push(`PREVIOUS Q&A:\n${prevTurns.map(t => `  Q: ${t.question}\n  A: ${t.answer.slice(0, 100)}`).join("\n")}`);
    }

    // Tour position
    parts.push(`TOUR POSITION: stop ${context.stopIndex + 1} of ${context.totalStops}`);

    return parts.join("\n");
  }

  private buildNarrativeReconnection(
    context: InterruptionContext,
    category: QuestionCategory,
    language: Language,
  ): string {
    // Find the best-matching reconnection strategy
    for (const strategy of RECONNECTION_STRATEGIES) {
      if (strategy.condition(context, category)) {
        const phrases = strategy.phrases[language] || strategy.phrases.en;
        if (phrases.length > 0) {
          return randomChoice(phrases);
        }
      }
    }
    // Fallback
    const fallbacks: Record<Language, string> = {
      en: "Now, where were we…",
      es: "Ahora, ¿dónde estábamos?",
      he: "עכשיו, איפה היינו…",
    };
    return fallbacks[language] || fallbacks.en;
  }

  private getMaxAnswerWords(category: QuestionCategory, followUpDepth: number): number {
    // Base limits by category
    const baseLimits: Record<QuestionCategory, number> = {
      "current-object": 60,
      technique: 70,
      historical: 80,
      artist: 70,
      comparison: 60,
      navigation: 30,
      personal: 50,
      deeper: 100,
      simpler: 40,
      general: 50,
      repeat: 0, // No new content — just repeat
    };

    const base = baseLimits[category] ?? 50;

    // Follow-ups should be shorter (the visitor already has context)
    if (followUpDepth > 0) {
      return Math.ceil(base * 0.7);
    }

    return base;
  }

  // ─── State ───────────────────────────────────────────────────────────

  /** Get all turns in this session */
  getTurns(): readonly QATurn[] { return this.turns; }

  /** Get the number of questions asked at the current stop */
  getQuestionsAtCurrentStop(): number { return this.consecutiveQuestionsAtStop; }

  /** Reset for a new tour */
  reset(): void {
    this.turns = [];
    this.consecutiveQuestionsAtStop = 0;
    this.currentStopIndex = -1;
  }

  /** Update language */
  setLanguage(lang: Language): void {
    this.config.language = lang;
  }
}

// =============================================================================
// FACTORY
// =============================================================================

export function createVoiceQAEngine(
  config: Partial<QASessionConfig> = {},
): VoiceQAEngine {
  return new VoiceQAEngine(config);
}

// =============================================================================
// HELPERS
// =============================================================================

function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
