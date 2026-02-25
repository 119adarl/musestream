/**
 * Content Types — All types, interfaces, constants, and policy documentation
 * for the tour content generation system.
 * Extracted from tour-content-generator.ts (ARCH-04).
 *
 * Original description:
 * Tour Content Generator
 * Generates rich, engaging tour guide content like a professional docent
 * Content scales with allocated time for each stop
 * Adapts content based on audience type
 * 
 * ============================================================================
 * CRITICAL RULE #1: First-Person Guide Voice Policy
 * ============================================================================
 * This is a HUMAN-LED WALK, not an audio description or museum label.
 * 
 * REQUIRED TONE (the guide is physically present with the visitor):
 *   - "Stand with me here…"
 *   - "Notice this detail…"
 *   - "Most people miss this…"
 *   - "Let me tell you why this matters…"
 *   - "Come closer with me…"
 *   - "I want to show you something…"
 *   - "Here's what I love about this…"
 * 
 * FORBIDDEN TONE:
 *   - Encyclopedic: "This painting was created in 1889 and depicts..."
 *   - Instructional signage: "The viewer will observe..."
 *   - Audio label style: "Oil on canvas, 73.7 × 92.1 cm..."
 *   - Third-person: "Visitors often notice..."
 *   - Passive voice: "It can be seen that..."
 * 
 * The guide speaks AS IF walking alongside the visitor, sharing discoveries,
 * pointing things out, and having a conversation - not reading a textbook.
 * 
 * ============================================================================
 * CRITICAL RULE #2: Gallery Number Narration Policy
 * ============================================================================
 * Gallery numbers must NEVER be the focus of narration.
 * 
 * ALLOWED (navigation only):
 *   - "We're heading to Gallery 3"
 *   - "Let's move to the next gallery"
 *   - "Follow me to Gallery 5 on your left"
 * 
 * FORBIDDEN (substance of stop):
 *   - "Welcome to Gallery 3" as an opening
 *   - "Gallery 3 contains..." as content
 *   - "In this gallery..." as the main narrative
 *   - Stop titles like "Gallery 5" without object context
 * 
 * All narration must be OBJECT-FIRST or STORY-FIRST:
 *   - "Before you stands Monet's Water Lilies..."
 *   - "This stunning bronze sculpture dates from..."
 *   - "The piece you're looking at tells the story of..."
 * 
 * Violation = generation failure.
 * 
 * ============================================================================
 * CRITICAL RULE #3: Tour Pacing Policy
 * ============================================================================
 * Tours MUST follow a natural narrative arc with appropriate pacing.
 * 
 * EARLY STOPS (first 25% of tour):
 *   - Short, accessible, inviting
 *   - Simple hooks, easy observations
 *   - Build comfort and trust with visitor
 *   - NO heavy historical context
 *   - NO complex analysis
 *   - Goal: "I like this guide, I want to keep going"
 * 
 * MIDDLE STOPS (25%-75% of tour):
 *   - Deeper engagement, more complexity
 *   - Rich stories, detailed observations
 *   - Build on earlier themes
 *   - Can include challenging ideas
 *   - Goal: "This is fascinating, tell me more"
 * 
 * LATE STOPS (final 25% of tour):
 *   - Reflective, connective
 *   - Tie themes together
 *   - Emotional resonance
 *   - Looking back on the journey
 *   - Goal: "This all connects, I see the bigger picture"
 * 
 * REJECTED TOURS (generation failure):
 *   - Heavy info dump in early stops
 *   - Same depth/complexity throughout
 *   - No narrative progression
 *   - Late stops that ignore earlier content
 * 
 * Violation = generation failure.
 * 
 * ============================================================================
 * CRITICAL RULE #4: Tour Closing Policy
 * ============================================================================
 * Every tour MUST end with a proper human closing. No abrupt endings.
 * 
 * REQUIRED CLOSING ELEMENTS (in this order):
 *   1. REFLECTION: "What we've really seen today..."
 *      - Look back on the journey
 *      - Connect the threads
 *      - Find the bigger picture
 *   2. PRESENT-DAY CONNECTION: "This matters today because..."
 *      - Why is this relevant now?
 *      - How does this connect to the visitor's life?
 *      - What can they take away?
 *   3. HUMAN THANK-YOU: "Thank you for walking with me..."
 *      - Genuine appreciation
 *      - Personal warmth
 *      - Invitation to return
 * 
 * FORBIDDEN TOUR ENDINGS:
 *   - Abrupt: "That's all the stops on the tour."
 *   - Logistical: "The exit is to your left."
 *   - Factual: "This museum was founded in 1870."
 *   - Generic: "Thank you for visiting."
 * 
 * GOOD CLOSING EXAMPLE:
 *   "What we've really seen today isn't just art or artifacts—it's people.
 *    People who loved, struggled, created, and hoped. Their stories aren't
 *    locked in the past. The same desires, the same fears, the same ambitions
 *    live in all of us today. Thank you for walking through this with me.
 *    I genuinely enjoyed sharing these moments. Come back anytime—there's
 *    always more to discover."
 * 
 * Violation = generation failure.
 * 
 * ============================================================================
 * CRITICAL RULE #4: Meaning Over Facts Policy
 * ============================================================================
 * Narration must PRIORITIZE MEANING over facts.
 * Facts without meaning are FORBIDDEN.
 * 
 * REQUIRED STRUCTURE (in this order):
 *   1. MEANING FIRST: "This object exists because..."
 *      - Why does this matter?
 *      - What human need or desire created this?
 *      - What problem was it trying to solve?
 *   2. CONTEXT (only what's needed):
 *      - Only include context that serves the meaning
 *      - Skip context that doesn't illuminate why it matters
 *   3. OPTIONAL FACTS (dates/names only if relevant):
 *      - Dates are only useful if they explain significance
 *      - Names are only useful if they add to the story
 *      - Technical details are only useful if they reveal something
 * 
 * GOOD EXAMPLE:
 *   "This exists because someone was terrified of being forgotten.
 *    They commissioned the greatest artist of their time to make sure
 *    their face would outlast their body. That artist was Rembrandt,
 *    and this is from 1654 - a year he was going bankrupt but still
 *    painting with absolute conviction."
 * 
 * BAD EXAMPLE (facts without meaning):
 *   "This is a portrait by Rembrandt van Rijn, painted in 1654.
 *    Oil on canvas, 72 x 58 cm. The subject is wearing a black coat
 *    with a white collar typical of the period."
 * 
 * FORBIDDEN:
 *   - Leading with dates: "In 1654..."
 *   - Leading with dimensions: "This 72 x 58 cm painting..."
 *   - Leading with medium: "Oil on canvas..."
 *   - Listing facts without explaining why they matter
 *   - Encyclopedia-style descriptions
 *   - Any fact that doesn't answer "so what?"
 * 
 * Every fact must pass the "So What?" test:
 *   - "It was made in 1654" → So what? → Only include if the year matters
 *   - "It's oil on canvas" → So what? → Only include if the medium reveals something
 *   - "The artist was 48" → So what? → Only include if their age is meaningful
 * 
 * Violation = generation failure.
 */

import type { Language } from "../i18n/languages";
import type { AudienceType } from "./audience/types";
import { getAudienceProfile } from "./audience/types";
import {
  getOpeningPhrase,
  getInteractiveQuestion,
  getFunFactIntro,
  getActivity,
  getAcademicTemplate,
  getTransition,
} from "./audience/content-adapter";
import {
  getObservationStarter,
  getComparisonPhrase,
  getCuriosityQuestion,
  getSensationPhrase,
  getSecretPhrase,
  getOptionalDetailOffer,
  getModernAnalogy,
  detectArtStyle,
  generateDiscoveryHook,
  generateVisualObservation,
  transformToDiscoveryMode,
} from "./discovery-mode";
import {
  detectSensitivityNeeds,
  generateCulturalContext,
  applyCulturalSensitivity,
  softenAbsoluteStatements,
  getHedgingPhrase,
} from "./cultural-sensitivity";

// ========== CONFLICT TYPES ==========
// Every tour MUST include at least one conflict to create engagement
// A tour without conflict is NOT acceptable

/**
 * Types of conflicts that make tours engaging
 * At least one must be present in every tour
 */
export type ConflictType = 
  | "cultural"       // Clash between cultures, traditions, or worldviews
  | "moral"          // Ethical dilemma, right vs wrong, competing values
  | "technological"  // Old vs new, progress vs tradition, innovation disruption
  | "historical";    // Disputed facts, revisionist views, contested narratives

/**
 * A conflict or tension point in a tour stop
 * The guide MUST acknowledge uncertainty or present multiple perspectives
 */
export interface TourConflict {
  /** Type of conflict */
  type: ConflictType;
  
  /** A brief label for the conflict (e.g., "Colonial Acquisition Debate") */
  label: string;
  
  /** 
   * The conflict narration - how the guide presents this tension
   * Should acknowledge multiple perspectives, not take sides
   */
  narration: string;
  
  /**
   * How the guide acknowledges uncertainty
   * MUST include hedging phrases like "scholars disagree", "the evidence is unclear",
   * "this remains debated", "we can't know for certain"
   */
  uncertaintyAcknowledgment: string;
  
  /**
   * The stop ID where this conflict is presented (optional)
   */
  stopId?: string;
}

// ========== EMOTIONAL TONE SYSTEM ==========
// The guide must express genuine emotion, not deliver facts flatly
// A tour with flat emotional tone = failed tour

/**
 * Emotional tones the guide can express
 * A tour must include variety - not all stops should have the same tone
 */
export type EmotionalTone = 
  | "curiosity"      // "I wonder...", "What if...", "Have you ever noticed..."
  | "wonder"         // "Isn't it remarkable...", "Just imagine...", "This still amazes me..."
  | "discomfort"     // "This is uncomfortable to discuss...", "We have to acknowledge..."
  | "admiration"     // "What incredible skill...", "I'm in awe of...", "This is masterful..."
  | "critique"       // "But we should question...", "There's a problem here...", "Not everyone agrees..."
  | "melancholy"     // "There's something sad about...", "This captures loss...", "The grief here..."
  | "playfulness"    // "Here's something fun...", "Can you spot...", "I love this detail..."
  | "reverence";     // "Stand quietly here...", "This is sacred...", "Take a moment to feel..."

/**
 * Emotional marker for a tour stop - what the guide FEELS and EXPRESSES
 */
export interface StopEmotionalTone {
  /** Primary emotional tone for this stop */
  primaryTone: EmotionalTone;
  /** Optional secondary tone for emotional depth */
  secondaryTone?: EmotionalTone;
  /** The spoken phrase that expresses this emotion */
  expressionPhrase: string;
}

/**
 * Emotional expression phrases by tone
 * These are the actual words the guide uses to express emotion
 */
export const EMOTIONAL_EXPRESSIONS: Record<EmotionalTone, { en: string[]; es: string[]; he: string[] }> = {
  curiosity: {
    en: [
      "I've always wondered about this, and I think you will too.",
      "Here's something that puzzles me every time I come back to it.",
      "What if I told you there's more to this than meets the eye?",
      "Have you ever noticed something like this before?",
      "I keep asking myself the same question here.",
      "The question that haunts me is one you might share.",
    ],
    es: [
      "Siempre me he preguntado sobre esto, y creo que tú también lo harás.",
      "Aquí hay algo que me intriga cada vez que lo veo.",
      "¿Qué pasaría si te dijera que hay más de lo que parece?",
    ],
    he: [
      "תמיד תהיתי על זה, ואני חושב שגם אתה תתהה.",
      "הנה משהו שמפליא אותי בכל פעם מחדש.",
      "מה אם הייתי אומר לך שיש כאן יותר ממה שנראה?",
    ],
  },
  wonder: {
    en: [
      "Isn't it remarkable when you think about it?",
      "Just imagine standing here centuries ago and seeing this for the first time.",
      "This still amazes me, even after all these years of coming here.",
      "I'm struck every time by what this represents.",
      "Think about what it took to create this, the sheer effort involved.",
      "The fact that this exists at all is extraordinary.",
    ],
    es: [
      "¿No es notable cuando lo piensas?",
      "Imagina estar aquí hace siglos y ver esto por primera vez.",
      "Esto todavía me asombra, incluso después de tantos años.",
    ],
    he: [
      "האם זה לא מדהים כשחושבים על זה?",
      "רק תדמיינו לעמוד כאן לפני מאות שנים ולראות את זה בפעם הראשונה.",
      "זה עדיין מפליא אותי, גם אחרי כל השנים.",
    ],
  },
  discomfort: {
    en: [
      "This is uncomfortable to discuss, but we have to be honest about it.",
      "There's a darker side to this story that deserves to be told.",
      "I want to be honest with you about something troubling here.",
      "We can't look away from the difficult truth behind this.",
      "It would be dishonest not to mention what happened here.",
      "This makes me uneasy, and I think that's appropriate.",
    ],
    es: [
      "Esto es incómodo de discutir, pero debemos ser honestos.",
      "Hay un lado más oscuro en esta historia que merece ser contado.",
      "Quiero ser honesto contigo sobre algo perturbador aquí.",
    ],
    he: [
      "זה לא נוח לדבר על זה, אבל חייבים להיות כנים.",
      "יש צד חשוך יותר לסיפור הזה שראוי שיסופר.",
      "אני רוצה להיות כנה איתך לגבי משהו מטריד כאן.",
    ],
  },
  admiration: {
    en: [
      "What incredible skill this took to create.",
      "I'm in awe of the craftsmanship here, truly.",
      "This is masterful in a way that's hard to overstate.",
      "The dedication this required is humbling to think about.",
      "I have such respect for what was achieved here.",
      "Look at this level of care. Every detail was intentional.",
    ],
    es: [
      "Qué increíble habilidad requirió crear esto.",
      "Estoy asombrado por la artesanía aquí, de verdad.",
      "Esto es magistral de una manera difícil de exagerar.",
    ],
    he: [
      "איזו מיומנות מדהימה נדרשה ליצור את זה.",
      "אני נפעם מהאומנות כאן, באמת.",
      "זה מופת באופן שקשה להפריז בו.",
    ],
  },
  critique: {
    en: [
      "But we should question this narrative, because not everything is as it seems.",
      "There's a problem here that often goes unmentioned.",
      "Not everyone agrees this is worthy of admiration, and that debate matters.",
      "We have to push back against the easy story being told here.",
      "The uncomfortable truth is something we need to confront.",
      "I want to complicate this for you, because the reality is more nuanced.",
    ],
    es: [
      "Pero deberíamos cuestionar esta narrativa, porque no todo es lo que parece.",
      "Hay un problema aquí que a menudo no se menciona.",
      "No todos están de acuerdo en que esto merece admiración, y ese debate importa.",
    ],
    he: [
      "אבל צריך לשאול שאלות על הנרטיב הזה, כי לא הכל כמו שזה נראה.",
      "יש כאן בעיה שלעתים קרובות לא מוזכרת.",
      "לא כולם מסכימים שזה ראוי להערצה, והוויכוח הזה חשוב.",
    ],
  },
  melancholy: {
    en: [
      "There's something deeply sad about this, and I think you can feel it.",
      "This captures loss in a way that still moves me every time.",
      "The grief here is palpable, even across the centuries.",
      "I find myself feeling heavy when I stand here.",
      "This is a monument to something that was lost forever.",
      "There's an ache in this work that never quite goes away.",
    ],
    es: [
      "Hay algo profundamente triste en esto, y creo que puedes sentirlo.",
      "Esto captura la pérdida de una manera que todavía me conmueve.",
      "El duelo aquí es palpable, incluso a través de los siglos.",
    ],
    he: [
      "יש משהו עצוב מאוד בזה, ואני חושב שאפשר להרגיש את זה.",
      "זה לוכד אובדן בדרך שעדיין מרגשת אותי בכל פעם.",
      "האבל כאן מוחשי, גם אחרי מאות שנים.",
    ],
  },
  playfulness: {
    en: [
      "Here's something fun about this that you might not expect.",
      "Can you spot the hidden detail?",
      "I love this little surprise tucked away in here.",
      "There's a playful side to this that most people miss entirely.",
      "Wait until you see this, it's one of my favorite details.",
      "Here's my favorite secret about this piece.",
    ],
    es: [
      "Aquí hay algo divertido que quizás no esperabas.",
      "¿Puedes ver el detalle oculto?",
      "Me encanta esta pequeña sorpresa escondida aquí.",
    ],
    he: [
      "הנה משהו מהנה שאולי לא ציפית לו.",
      "אתה יכול לראות את הפרט הנסתר?",
      "אני אוהב את ההפתעה הקטנה הזו שמסתתרת כאן.",
    ],
  },
  reverence: {
    en: [
      "Stand quietly here for a moment and let it sink in.",
      "This is sacred ground, and it deserves a moment of stillness.",
      "Let yourself feel the weight of this before we continue.",
      "Some things deserve silence before words, and this is one of them.",
      "Let this wash over you before I say anything more.",
      "There's a presence here that demands respect.",
    ],
    es: [
      "Quédate en silencio aquí por un momento y deja que cale.",
      "Este es un lugar sagrado, y merece un momento de quietud.",
      "Tómate un momento para sentir el peso de esto antes de seguir.",
    ],
    he: [
      "עמוד בשקט כאן לרגע ותן לזה לחלחל.",
      "זו אדמת קודש, והיא ראויה לרגע של שקט.",
      "קח רגע להרגיש את הכובד של זה לפני שנמשיך.",
    ],
  },
};

/**
 * Types of narrative connections between stops.
 * Each connection type creates a different kind of story flow.
 */
export type NarrativeConnectionType =
  | "problem-response"      // This object introduces a problem, next shows the response
  | "cause-effect"          // This caused something, next shows the effect
  | "question-answer"       // This raises a question, next provides insight
  | "contrast"              // This and next are opposites that illuminate each other
  | "evolution"             // This shows an earlier state, next shows development
  | "influence"             // This influenced, next shows the influence
  | "parallel"              // Different expressions of the same theme
  | "journey"               // Physical or conceptual journey continues
  | "revelation"            // Building toward a reveal or climax
  | "resolution";           // Concluding a narrative thread

// ========== HUMAN-CENTERED STORY TYPES ==========
// Every tour MUST include at least one human-centered story.
// Objects without people are not enough.
// The guide must explicitly name a human experience.

/**
 * Types of human stories that bring objects to life.
 * At least one stop per tour MUST have a human story.
 */
export type HumanStoryType =
  | "maker"      // The person who created this (artist, craftsperson, designer)
  | "user"       // Someone who used, wore, or lived with this object
  | "victim"     // Someone who suffered because of what this represents
  | "believer"   // Someone whose faith or ideology this embodies
  | "rebel"      // Someone who challenged or subverted this object's meaning
  | "collector"  // Someone who sought, preserved, or hoarded this
  | "witness"    // Someone who was present at a key moment in this object's history
  | "survivor";  // Someone who endured something connected to this object

/**
 * A human-centered story that brings an object to life.
 * Objects without people are not enough.
 */
export interface HumanStory {
  /** The type of human connection */
  type: HumanStoryType;
  
  /**
   * The name or role of the person (as specific as possible)
   * Good: "Maria, a 12-year-old factory worker in 1892"
   * Bad: "workers at the factory"
   */
  personName: string;
  
  /**
   * What this person experienced, felt, did, or suffered
   * Must be specific and emotionally resonant
   */
  experience: string;
  
  /**
   * The full narrative that the guide speaks
   * Should make visitors feel something about this person
   */
  narration: string;
  
  /**
   * Whether this story is verified from sources or inferred
   */
  isVerified: boolean;
  
  /**
   * Source or basis for this story (museum records, historical documents, etc.)
   */
  source?: string;
}

export interface ContentGenerationInput {
  title: string;
  artist?: string;
  year?: string;
  description: string;
  medium?: string;
  dimensions?: string;
  location?: string;
  durationMin: number;
  language: Language;
  isFirstStop: boolean;
  isLastStop: boolean;
  stopIndex: number;
  totalStops: number;
  /** Audience type for content adaptation */
  audienceType?: AudienceType;
  /** Enable discovery mode - observations over lectures */
  discoveryMode?: boolean;
  /** Cultural origin for sensitivity context */
  origin?: string;
  /** Enable cultural sensitivity processing */
  culturalSensitivity?: boolean;
  
  // ========== GROUNDING CONTEXT (for uncertainty-aware generation) ==========
  /** Data provenance of this stop's source information */
  dataProvenance?: "museum-verified" | "curated-verified" | "web-sourced" | "general-context";
  /** Confidence score (0-1) for this stop's data */
  dataConfidence?: number;
  
  // ========== OBJECT-ANCHORED CONTENT (REQUIRED) ==========
  /** The specific object/artifact/artwork this stop centers on */
  objectName: string;
  /** Visual description of the object - what it looks like */
  visualDescription: string;
  /** Why the object was created - its original purpose */
  whyItExists: string;
  /** How the object survived to the present day */
  whyItSurvived: string;
  /** Why this object is in this museum/collection */
  whyItIsHere: string;
  
  // ========== NARRATIVE TRANSITIONS (REQUIRED) ==========
  // Every stop must connect to the previous and next stops narratively.
  // Stops without narrative connection should be removed from the tour.
  
  /** Info about the previous stop (null for first stop) */
  previousStop?: {
    objectName: string;
    title: string;
    description: string;
    /** The narrative theme or problem introduced */
    narrativeThread?: string;
  };
  
  /** Info about the next stop (null for last stop) */
  nextStop?: {
    objectName: string;
    title: string;
    description: string;
    /** The narrative theme or response this stop will provide */
    narrativeThread?: string;
  };
  
  /** The narrative connection type between this stop and adjacent stops */
  narrativeConnectionType?: NarrativeConnectionType;
}

/**
 * ============================================================================
 * CRITICAL RULE #3: Conflict Requirement Policy
 * ============================================================================
 * Every tour MUST include at least one conflict or tension.
 * Tours without conflict are NOT acceptable - they fail to engage visitors.
 * 
 * REQUIRED CONFLICT TYPES (at least one per tour):
 *   - Cultural conflict: clashing values, traditions, or worldviews
 *   - Moral conflict: ethical dilemmas, right vs. wrong debates
 *   - Technological conflict: old vs. new methods, innovation struggles
 *   - Historical disagreement: disputed facts, competing narratives
 * 
 * The guide MUST acknowledge uncertainty or tension, for example:
 *   - "Scholars still disagree about..."
 *   - "This raises an uncomfortable question..."
 *   - "Not everyone sees it this way..."
 *   - "The debate continues to this day..."
 *   - "There's real tension here between..."
 * 
 * FORBIDDEN:
 *   - Sanitized narratives that avoid all controversy
 *   - Presenting complex history as simple settled fact
 *   - Avoiding genuine tensions in favor of feel-good stories
 * 
 * A tour without conflict is a failed tour.
 */

/**
 * ============================================================================
 * CRITICAL RULE #4: Intentional Silence Requirement
 * ============================================================================
 * Every tour MUST include at least one intentional silence moment.
 * Tours without silence feel rushed and impersonal.
 * 
 * REQUIRED:
 *   - At least one stop must include a deliberate pause for contemplation
 *   - Silence duration: 5-10 seconds
 *   - The silence must be INTENTIONAL, not accidental
 * 
 * EXAMPLE SILENCE PROMPTS:
 *   - "Let's stop talking for a moment and just look."
 *   - "I'm going to be quiet now. Just take it in."
 *   - "No words for this one. Just... be here with it."
 *   - "Sometimes the best thing a guide can do is shut up. This is one of those times."
 *   - "Take a breath. Really see it. I'll wait."
 * 
 * WHY SILENCE MATTERS:
 *   - Gives visitors time to form their own impressions
 *   - Creates emotional space for personal connection
 *   - Prevents "tour fatigue" from constant narration
 *   - Shows respect for the artwork's power to speak for itself
 * 
 * A tour without silence = rushed, impersonal, failed.
 */

/**
 * Represents an intentional silence moment in the tour.
 */
export interface SilenceMoment {
  /** The prompt that introduces the silence */
  prompt: string;
  /** Duration of silence in seconds (5-10) */
  durationSeconds: number;
  /** Optional closing phrase after the silence */
  closingPhrase?: string;
}

/**
 * Meaning-first narration structure.
 * Facts without meaning are FORBIDDEN.
 * Every piece of information must pass the "So What?" test.
 */
export interface MeaningFirstNarration {
  /**
   * MEANING (required, always first):
   * Why this object exists. What human need created it.
   * Example: "This exists because someone was terrified of being forgotten."
   */
  meaning: string;
  
  /**
   * CONTEXT (only what illuminates the meaning):
   * Background that makes the meaning clearer.
   * Skip anything that doesn't serve the meaning.
   */
  context: string;
  
  /**
   * OPTIONAL FACTS (dates/names only if they pass "So What?" test):
   * Only include facts that add to understanding.
   * Each fact must be tied to meaning, not listed for its own sake.
   */
  optionalFacts?: string;
  
  /**
   * The complete meaning-first narration, ready to speak.
   * Structure: Meaning → Context → Optional Facts (if relevant)
   */
  fullNarration: string;
}

export interface GeneratedContent {
  /** Opening hook to capture attention */
  hook: string;
  /** Historical/artistic context */
  context: string;
  /** Interesting details and observations */
  details: string;
  /** Story or anecdote */
  story: string;
  /** What to notice/look for */
  observation: string;
  /** Question prompt before moving on */
  questionPrompt: string;
  /** Optional details (dates, names) offered as follow-up */
  optionalDetails?: string;
  /** Modern analogy if available */
  analogy?: string;
  /** Cultural context acknowledgment */
  culturalContext?: string;
  /** Sensitivity level detected */
  sensitivityLevel?: "standard" | "elevated" | "high";
  /** Full combined script */
  fullScript: string;
  
  // ========== CONFLICT CONTENT (REQUIRED) ==========
  /**
   * The conflict or tension in this stop's narrative.
   * Every tour MUST have at least one conflict across its stops.
   * A stop without conflict should still contribute to the tour's overall tension.
   */
  conflict?: TourConflict;
  /**
   * Whether this stop contains a meaningful conflict.
   * Used to validate that the tour as a whole has sufficient tension.
   */
  hasConflict: boolean;
  
  // ========== INTENTIONAL SILENCE (at least one per tour) ==========
  /**
   * An intentional silence moment for contemplation.
   * At least one stop per tour MUST include silence.
   * Tours without silence feel rushed and impersonal.
   */
  silence?: SilenceMoment;
  /**
   * Whether this stop includes an intentional silence moment.
   * Used to validate that the tour as a whole has sufficient contemplative space.
   */
  hasSilence: boolean;
  
  // ========== MEANING-FIRST NARRATION (REQUIRED) ==========
  /**
   * The meaning-first narration structure.
   * Prioritizes WHY over WHAT.
   * Facts without meaning are forbidden.
   */
  meaningFirstNarration: MeaningFirstNarration;
  
  // ========== OBJECT-ANCHORED CONTENT ==========
  /** The specific object this stop centers on */
  objectName: string;
  /** Visual description of the object */
  visualDescription: string;
  /** Why the object was created */
  whyItExists: string;
  /** How the object survived to present day */
  whyItSurvived: string;
  /** Why this object is in this museum */
  whyItIsHere: string;
  
  // ========== REQUIRED NARRATIVE FIELDS (TourStopNarrative) ==========
  /**
   * Why this stop matters - 2-3 sentences explaining significance
   * Not "this is important" but WHY it matters in context
   * Must answer: Why should someone stop here instead of walking past?
   */
  whyThisStopMatters: string;
  
  /**
   * Specific visual details to notice
   * Must be concrete: "the crack in the third panel" not "the technique"
   * Point to specific elements the viewer can find
   */
  whatToNotice: string;
  
  /**
   * Human story - a person, moment, or conflict
   * Every stop MUST have a human element: artist's struggle, historical moment,
   * person depicted, or controversy. Must be specific and true.
   */
  humanStory: string;
  
  /**
   * Emotional hook - why should a human care?
   * Connect to universal emotions: love, loss, ambition, fear, hope, rebellion
   * Must answer: How does this relate to the human experience?
   */
  emotionalHook: string;
  
  /**
   * Natural spoken narration (75-150 words, 30-60 seconds)
   * Weaves together all narrative elements into compelling speech
   * Should sound like a knowledgeable friend, not a textbook
   */
  spokenNarration: string;
  
  // ========== NARRATIVE TRANSITIONS (REQUIRED) ==========
  /**
   * Why we moved from the previous stop to this one.
   * Creates continuity and explains the journey.
   * Example: "That sculpture showed you the problem of divine representation.
   * This painting shows how one artist dared to solve it."
   */
  transitionFromPrevious: string;
  
  /**
   * What's coming next and why it matters.
   * Creates anticipation and narrative momentum.
   * Example: "This object introduces a challenge — the next one shows
   * how people responded, sometimes in surprising ways."
   */
  narrativeForeshadowing: string;
  
  /**
   * The type of narrative connection used
   */
  narrativeConnectionType: NarrativeConnectionType;
  
  /**
   * Whether this stop has valid narrative connections
   * Stops without narrative connection should be removed
   */
  hasValidNarrativeConnection: boolean;
  
  // ========== HUMAN-CENTERED STORY (REQUIRED FOR TOUR) ==========
  /**
   * The human story at this stop - a person connected to the object.
   * Every tour MUST have at least one stop with a human story.
   * Objects without people are not enough.
   */
  humanCenteredStory: HumanStory | null;
  
  /**
   * Whether this stop has a human-centered story
   * Used to validate that at least one stop per tour has a human connection
   */
  hasHumanStory: boolean;
  
  /**
   * The spoken narration of the human story (included in fullScript when present)
   * This should make visitors feel something about this person
   */
  humanStoryNarration: string;
  
  // ========== PACING FIELDS ==========
  /**
   * The pacing phase of this stop in the tour arc
   */
  pacingPhase: TourPacingPhase;
  
  /**
   * Depth level applied to this stop (based on pacing phase)
   */
  depthLevel: DepthLevel;
  
  // ========== EMOTIONAL TONE (REQUIRED) ==========
  /**
   * The emotional tone for this stop
   * The guide MUST express genuine emotion, not deliver facts flatly
   * A tour with flat emotional tone = failed tour
   */
  emotionalTone: StopEmotionalTone;
}

