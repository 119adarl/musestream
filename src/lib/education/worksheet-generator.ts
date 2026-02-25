/**
 * Worksheet Generator — Field Trip Education
 *
 * Auto-generates observation worksheets based on planned tour stops.
 * Questions progress from "What do you see?" → "What do you think?" →
 * "How does this connect to [curriculum topic]?"
 *
 * Supports export as JSON (for rendering as PDF or shareable link).
 */

import type { VisitPlanStop } from "@/types/tour";
import type { GradeLevel, SubjectArea } from "../field-trip-engine";

// =============================================================================
// TYPES
// =============================================================================

export type QuestionTier = "observe" | "interpret" | "connect";

export interface WorksheetQuestion {
  id: string;
  /** Which stop this question references */
  stopIndex: number;
  stopTitle: string;
  /** Question tier — observe → interpret → connect */
  tier: QuestionTier;
  /** The question text */
  question: string;
  /** Space allocation hint: "short" (1-2 lines), "medium" (3-4), "long" (5+) */
  responseSpace: "short" | "medium" | "long";
  /** Optional hint for struggling students */
  hint?: string;
  /** Curriculum connection (if tier === "connect") */
  curriculumLink?: string;
}

export interface Worksheet {
  id: string;
  title: string;
  museumName: string;
  grade: GradeLevel;
  subject: SubjectArea;
  curriculumTopic?: string;
  /** Total questions (5-8 per spec) */
  questions: WorksheetQuestion[];
  /** Student name field */
  studentNameField: boolean;
  /** Date field */
  dateField: boolean;
  /** Created timestamp */
  createdAt: string;
}

// =============================================================================
// QUESTION TEMPLATES
// =============================================================================

const OBSERVE_TEMPLATES: Record<GradeLevel, string[]> = {
  "K-2": [
    "Look at \"{stop}\". Draw or write one thing you see.",
    "What colors do you notice in \"{stop}\"?",
    "Is \"{stop}\" big or small? How does the size make you feel?",
    "What shapes can you find in \"{stop}\"?",
  ],
  "3-5": [
    "Look carefully at \"{stop}\". List three specific details you notice.",
    "What is the first thing your eye goes to in \"{stop}\"? Why do you think that is?",
    "Describe the colors and lighting in \"{stop}\". Are they warm or cool? Bright or dark?",
    "What materials do you think \"{stop}\" is made of? What clues tell you?",
  ],
  "6-8": [
    "Examine \"{stop}\" for 30 seconds without reading the label. Describe three specific visual details.",
    "What mood or emotion does \"{stop}\" create? Point to specific elements that create that feeling.",
    "Describe the composition of \"{stop}\" — where is the focal point and how does the artist guide your eye?",
    "What techniques can you identify in \"{stop}\"? How do they affect the overall impact?",
  ],
  "9-12": [
    "Conduct a formal analysis of \"{stop}\": identify the use of line, color, shape, texture, and space.",
    "How does the artist manipulate light in \"{stop}\"? What effect does this create?",
    "Describe the relationship between positive and negative space in \"{stop}\".",
    "Identify the medium and technique used in \"{stop}\". How do they serve the artist's intent?",
  ],
};

const INTERPRET_TEMPLATES: Record<GradeLevel, string[]> = {
  "K-2": [
    "If \"{stop}\" could talk, what would it say?",
    "How does \"{stop}\" make you feel? Happy, sad, curious, or something else?",
    "What do you think is happening in \"{stop}\"? Tell a story about it.",
  ],
  "3-5": [
    "Why do you think the artist made \"{stop}\"? What were they trying to say?",
    "If you could ask the artist of \"{stop}\" one question, what would it be?",
    "What story do you think \"{stop}\" is telling? What clues in the artwork support your idea?",
    "Would you hang \"{stop}\" in your room? Why or why not?",
  ],
  "6-8": [
    "What message or theme do you think the artist of \"{stop}\" is communicating? Support your interpretation with visual evidence.",
    "How might the meaning of \"{stop}\" have been different when it was first created vs. today?",
    "Compare \"{stop}\" to something from your own life — a movie, book, song, or experience. What connections do you see?",
    "What do you think the artist wanted viewers to feel or think? Did it work on you?",
  ],
  "9-12": [
    "Develop an interpretive thesis for \"{stop}\". What is the work's central argument or idea? Cite specific visual evidence.",
    "How does the historical context of \"{stop}\" shape its meaning? Would it mean something different if created today?",
    "Analyze \"{stop}\" through a specific lens: feminist, post-colonial, Marxist, or psychological. What does that lens reveal?",
    "Evaluate the effectiveness of \"{stop}\" as a work of art. What makes it succeed or fail?",
  ],
};

const CONNECT_TEMPLATES: Record<GradeLevel, string[]> = {
  "K-2": [
    "Does \"{stop}\" remind you of anything you've learned about in class?",
    "How is \"{stop}\" similar to or different from art you see today?",
  ],
  "3-5": [
    "How does \"{stop}\" connect to what you're learning about {topic} in class?",
    "If the artist of \"{stop}\" were alive today, how might they address {topic}?",
    "What can \"{stop}\" teach us about {topic}?",
  ],
  "6-8": [
    "Explain how \"{stop}\" reflects the social or political context of {topic}. Use specific details from the artwork.",
    "How does \"{stop}\" challenge or support what you've learned about {topic} in class?",
    "If you were writing an essay about {topic}, how would you use \"{stop}\" as evidence?",
  ],
  "9-12": [
    "Construct an argument connecting \"{stop}\" to the broader themes of {topic}. How does the artwork serve as a primary source?",
    "How does \"{stop}\" complicate or deepen your understanding of {topic}? What nuances does it reveal?",
    "Compare the perspective presented in \"{stop}\" with another source you've studied about {topic}. Where do they agree and diverge?",
  ],
};

// =============================================================================
// GENERATOR
// =============================================================================

/**
 * Generate a worksheet with 5-8 questions based on the planned tour stops.
 * Questions progress from observation → interpretation → connection.
 */
export function generateWorksheet(params: {
  stops: Array<Pick<VisitPlanStop, "title" | "sectionHint">>;
  museumName: string;
  grade: GradeLevel;
  subject: SubjectArea;
  curriculumTopic?: string;
  maxQuestions?: number;
}): Worksheet {
  const { stops, museumName, grade, subject, curriculumTopic, maxQuestions = 8 } = params;
  const questions: WorksheetQuestion[] = [];
  const targetCount = Math.min(maxQuestions, Math.max(5, stops.length));

  // Distribute across tiers: ~40% observe, ~35% interpret, ~25% connect
  const observeCount = Math.ceil(targetCount * 0.4);
  const interpretCount = Math.ceil(targetCount * 0.35);
  const connectCount = Math.max(1, targetCount - observeCount - interpretCount);

  // Select stops to feature (spread evenly across the tour)
  const stepSize = Math.max(1, Math.floor(stops.length / targetCount));

  let qIndex = 0;

  // OBSERVE questions (early stops)
  for (let i = 0; i < observeCount && qIndex < targetCount; i++) {
    const stopIdx = Math.min(i * stepSize, stops.length - 1);
    const stop = stops[stopIdx];
    const templates = OBSERVE_TEMPLATES[grade];
    const template = templates[i % templates.length];

    questions.push({
      id: `ws_q${qIndex}`,
      stopIndex: stopIdx,
      stopTitle: stop.title,
      tier: "observe",
      question: template.replace("{stop}", stop.title),
      responseSpace: grade === "K-2" ? "short" : "medium",
      hint: grade === "K-2" || grade === "3-5"
        ? "Look carefully before you write. There's no wrong answer!"
        : undefined,
    });
    qIndex++;
  }

  // INTERPRET questions (middle stops)
  for (let i = 0; i < interpretCount && qIndex < targetCount; i++) {
    const stopIdx = Math.min((observeCount + i) * stepSize, stops.length - 1);
    const stop = stops[stopIdx];
    const templates = INTERPRET_TEMPLATES[grade];
    const template = templates[i % templates.length];

    questions.push({
      id: `ws_q${qIndex}`,
      stopIndex: stopIdx,
      stopTitle: stop.title,
      tier: "interpret",
      question: template.replace("{stop}", stop.title),
      responseSpace: "medium",
    });
    qIndex++;
  }

  // CONNECT questions (later stops, with curriculum topic)
  for (let i = 0; i < connectCount && qIndex < targetCount; i++) {
    const stopIdx = Math.min(
      (observeCount + interpretCount + i) * stepSize,
      stops.length - 1,
    );
    const stop = stops[stopIdx];
    const templates = CONNECT_TEMPLATES[grade];
    const template = templates[i % templates.length];
    const topic = curriculumTopic || subject;

    questions.push({
      id: `ws_q${qIndex}`,
      stopIndex: stopIdx,
      stopTitle: stop.title,
      tier: "connect",
      question: template
        .replace("{stop}", stop.title)
        .replace("{topic}", topic),
      responseSpace: "long",
      curriculumLink: curriculumTopic
        ? `Connects to your study of ${curriculumTopic}`
        : undefined,
    });
    qIndex++;
  }

  return {
    id: `ws_${Date.now()}`,
    title: `${museumName} Tour Worksheet`,
    museumName,
    grade,
    subject,
    curriculumTopic,
    questions,
    studentNameField: true,
    dateField: true,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Get the question distribution for a worksheet.
 */
export function getWorksheetStats(worksheet: Worksheet): {
  total: number;
  observe: number;
  interpret: number;
  connect: number;
  stopsReferenced: number;
} {
  const tiers = worksheet.questions.reduce(
    (acc, q) => {
      acc[q.tier]++;
      return acc;
    },
    { observe: 0, interpret: 0, connect: 0 } as Record<QuestionTier, number>,
  );

  const uniqueStops = new Set(worksheet.questions.map((q) => q.stopIndex));

  return {
    total: worksheet.questions.length,
    ...tiers,
    stopsReferenced: uniqueStops.size,
  };
}
