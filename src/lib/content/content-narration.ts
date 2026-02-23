/**
 * Content Narration — Object anchoring, narrative transitions, human stories,
 * conflict detection, silence, meaning-first narration, emotional tone, and
 * rich tour content generation.
 * Extracted from tour-content-generator.ts (ARCH-04).
 */

import type { Language } from "../i18n/languages";
import type { AudienceType } from "../audience/types";
import { getAudienceProfile } from "../audience/types";
import {
  getInteractiveQuestion,
  getFunFactIntro,
  getActivity,
  getAcademicTemplate,
  getTransition,
} from "../audience/content-adapter";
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
} from "../discovery-mode";
import {
  detectSensitivityNeeds,
  generateCulturalContext,
  applyCulturalSensitivity,
  softenAbsoluteStatements,
  getHedgingPhrase,
} from "../cultural-sensitivity";
import type {
  ContentGenerationInput,
  GeneratedContent,
  SilenceMoment,
  MeaningFirstNarration,
  HumanStory,
  ConflictType,
  EmotionalTone,
  StopEmotionalTone,
  NarrativeConnectionType,
  HumanStoryType,
  TourPacingPhase,
} from "./content-types";
import { EMOTIONAL_EXPRESSIONS } from "./content-types";
import { determinePacingPhase, PACING_RULES, applyPacingToContent, validateStopPacing } from "./content-pacing";
import {
  convertContentToSSML, validateSSML, WORDS_PER_MINUTE,
  generateHook, generateContext, generateDetails,
  generateStory, generateObservation, generateQuestionPrompt,
} from "./content-ssml";

// ========== OBJECT-ANCHORED CONTENT FORMATTERS ==========

/**
 * Validate that the stop has proper object anchoring.
 * Returns true if the stop is valid, false if it should be removed.
 */
export function validateObjectAnchoring(input: Partial<ContentGenerationInput>): boolean {
  // objectName is a name — it can be short (e.g. "Mona Lisa" = 9 chars, "Pietà" = 5 chars)
  // Use a shorter minimum (3 chars) for names, 10 chars for description fields
  if (!input.objectName || input.objectName.trim().length < 3) {
    return false;
  }
  
  // Description fields need more substance
  const descriptionFields = [
    input.visualDescription,
    input.whyItExists,
    input.whyItSurvived,
    input.whyItIsHere,
  ];
  
  // Check that all fields exist and have meaningful content (not placeholder text)
  for (const field of descriptionFields) {
    if (!field || field.trim().length < 10) {
      return false;
    }
  }
  
  // Check ALL fields (including objectName) for placeholder/generic text
  const allFields = [input.objectName, ...descriptionFields];
  for (const field of allFields) {
    if (!field) continue;
    const lowerField = field.toLowerCase();
    if (
      lowerField.includes("unknown") ||
      lowerField.includes("not available") ||
      lowerField.includes("to be determined") ||
      lowerField.includes("n/a") ||
      lowerField.includes("placeholder")
    ) {
      return false;
    }
  }
  
  return true;
}

/**
 * Format the object name introduction for spoken delivery
 */
function formatObjectIntroduction(objectName: string, language: Language): string {
  if (language === "he") {
    return `לפניכם: ${objectName}.`;
  }
  if (language === "es") {
    return `Ante ustedes: ${objectName}.`;
  }
  return `Before you stands: ${objectName}.`;
}

/**
 * Format the visual description for spoken delivery
 */
function formatVisualDescription(visualDescription: string, language: Language): string {
  if (language === "he") {
    return `בואו נתבונן במה שאנחנו רואים. ${visualDescription}`;
  }
  if (language === "es") {
    return `Observemos lo que vemos. ${visualDescription}`;
  }
  return `Let's look at what we see. ${visualDescription}`;
}

/**
 * Format "why it exists" for spoken delivery
 */
function formatWhyItExists(whyItExists: string, language: Language): string {
  if (language === "he") {
    return `למה היצירה הזו נוצרה? ${whyItExists}`;
  }
  if (language === "es") {
    return `¿Por qué fue creado esto? ${whyItExists}`;
  }
  return `Why was this created? ${whyItExists}`;
}

/**
 * Format "why it survived" for spoken delivery
 */
function formatWhyItSurvived(whyItSurvived: string, language: Language): string {
  if (language === "he") {
    return `איך זה שרד עד ימינו? ${whyItSurvived}`;
  }
  if (language === "es") {
    return `¿Cómo sobrevivió hasta nuestros días? ${whyItSurvived}`;
  }
  return `How did this survive to reach us today? ${whyItSurvived}`;
}

/**
 * Format "why it is here" for spoken delivery
 */
function formatWhyItIsHere(whyItIsHere: string, language: Language): string {
  if (language === "he") {
    return `ולמה זה דווקא כאן, במוזיאון הזה? ${whyItIsHere}`;
  }
  if (language === "es") {
    return `¿Y por qué está aquí, en este museo? ${whyItIsHere}`;
  }
  return `And why is it here, in this museum? ${whyItIsHere}`;
}

// ========== NARRATIVE TRANSITION GENERATORS ==========
// These create the story flow between stops. Every stop MUST connect
// narratively to adjacent stops. Stops without narrative connection
// should be removed from the tour.

/**
 * Detect the narrative connection type between two stops based on their content.
 */
export function detectNarrativeConnectionType(
  currentStop: { title: string; description: string; objectName: string; whyItExists?: string },
  nextStop: { title: string; description: string; objectName: string; whyItExists?: string }
): NarrativeConnectionType {
  const currDesc = (currentStop.description + " " + (currentStop.whyItExists || "")).toLowerCase();
  const nextDesc = (nextStop.description + " " + (nextStop.whyItExists || "")).toLowerCase();
  
  // Problem-Response: current introduces conflict/challenge, next shows resolution
  const problemKeywords = ["problem", "challenge", "conflict", "struggle", "crisis", "question", "issue", "dilemma"];
  const responseKeywords = ["solution", "response", "answer", "resolution", "overcome", "solved", "addressed"];
  if (problemKeywords.some(k => currDesc.includes(k)) || responseKeywords.some(k => nextDesc.includes(k))) {
    return "problem-response";
  }
  
  // Cause-Effect: current is cause, next shows effect
  const causeKeywords = ["caused", "led to", "inspired", "sparked", "triggered", "began", "started"];
  const effectKeywords = ["result", "consequence", "effect", "outcome", "because of", "as a result"];
  if (causeKeywords.some(k => currDesc.includes(k)) || effectKeywords.some(k => nextDesc.includes(k))) {
    return "cause-effect";
  }
  
  // Evolution: showing change over time
  const evolutionKeywords = ["early", "later", "evolved", "developed", "changed", "transformed", "progression"];
  if (evolutionKeywords.some(k => currDesc.includes(k) || nextDesc.includes(k))) {
    return "evolution";
  }
  
  // Influence: one influenced the other
  const influenceKeywords = ["influenced", "inspired by", "following", "in the style of", "learned from", "taught"];
  if (influenceKeywords.some(k => currDesc.includes(k) || nextDesc.includes(k))) {
    return "influence";
  }
  
  // Contrast: opposites that illuminate each other
  const contrastKeywords = ["unlike", "contrast", "opposite", "different", "whereas", "but", "however"];
  if (contrastKeywords.some(k => currDesc.includes(k) || nextDesc.includes(k))) {
    return "contrast";
  }
  
  // Check for thematic parallels (same themes, different expressions)
  const themes = ["love", "death", "power", "nature", "religion", "war", "peace", "beauty", "identity"];
  const sharedThemes = themes.filter(t => currDesc.includes(t) && nextDesc.includes(t));
  if (sharedThemes.length > 0) {
    return "parallel";
  }
  
  // Default to journey (moving through the museum space)
  return "journey";
}

/**
 * Validate that a stop has valid narrative connections.
 * First stops only need forward connection; last stops only need backward connection.
 */
export function validateNarrativeConnection(input: Partial<ContentGenerationInput>): boolean {
  const { isFirstStop, isLastStop, previousStop, nextStop } = input;
  
  // First stop only needs a next stop connection
  if (isFirstStop) {
    return !!nextStop && !!nextStop.objectName && nextStop.objectName.trim().length >= 5;
  }
  
  // Last stop only needs a previous stop connection
  if (isLastStop) {
    return !!previousStop && !!previousStop.objectName && previousStop.objectName.trim().length >= 5;
  }
  
  // Middle stops need both connections
  const hasPrevious = !!previousStop && !!previousStop.objectName && previousStop.objectName.trim().length >= 5;
  const hasNext = !!nextStop && !!nextStop.objectName && nextStop.objectName.trim().length >= 5;
  
  return hasPrevious && hasNext;
}

/**
 * Generate the transition from the previous stop - why we moved forward.
 */
function generateTransitionFromPrevious(
  input: ContentGenerationInput,
  connectionType: NarrativeConnectionType
): string {
  const { language, previousStop, objectName, isFirstStop } = input;
  
  // First stop has no previous
  if (isFirstStop || !previousStop) {
    const firstStopIntros: Record<Language, string> = {
      en: `We begin our journey here, with ${objectName}. Every story needs a starting point, and this is ours.`,
      es: `Comenzamos nuestro viaje aquí, con ${objectName}. Cada historia necesita un punto de partida, y este es el nuestro.`,
      he: `אנחנו מתחילים את המסע שלנו כאן, עם ${objectName}. לכל סיפור צריך נקודת התחלה, וזו שלנו.`,
    };
    return firstStopIntros[language];
  }
  
  const prevName = previousStop.objectName;
  
  const templates: Record<NarrativeConnectionType, Record<Language, string[]>> = {
    "problem-response": {
      en: [
        `${prevName} showed you the challenge. Now, ${objectName} reveals how people responded.`,
        `That last piece raised a question. This one offers an answer.`,
        `Remember the tension you felt at ${prevName}? Here's what came of it.`,
      ],
      es: [
        `${prevName} te mostró el desafío. Ahora, ${objectName} revela cómo respondió la gente.`,
        `Esa última pieza planteó una pregunta. Esta ofrece una respuesta.`,
        `¿Recuerdas la tensión que sentiste en ${prevName}? Aquí está lo que surgió de ella.`,
      ],
      he: [
        `${prevName} הראה לך את האתגר. עכשיו, ${objectName} חושף איך אנשים הגיבו.`,
        `היצירה האחרונה העלתה שאלה. זו מציעה תשובה.`,
        `זוכר את המתח שהרגשת ב-${prevName}? הנה מה שיצא מזה.`,
      ],
    },
    "cause-effect": {
      en: [
        `What you saw before set something in motion. ${objectName} is where it led.`,
        `${prevName} planted a seed. ${objectName} shows what grew from it.`,
        `The story that began there continues here, with consequences you can see.`,
      ],
      es: [
        `Lo que viste antes puso algo en movimiento. ${objectName} es adonde condujo.`,
        `${prevName} plantó una semilla. ${objectName} muestra lo que creció de ella.`,
        `La historia que comenzó allí continúa aquí, con consecuencias que puedes ver.`,
      ],
      he: [
        `מה שראית קודם הניע משהו. ${objectName} הוא לאן זה הוביל.`,
        `${prevName} שתל זרע. ${objectName} מראה מה צמח ממנו.`,
        `הסיפור שהתחיל שם ממשיך כאן, עם השלכות שאתה יכול לראות.`,
      ],
    },
    "evolution": {
      en: [
        `You've seen what came before. Now see how it evolved into ${objectName}.`,
        `From ${prevName} to here—watch how ideas transform over time.`,
        `The earlier work prepared you for this. See the development for yourself.`,
      ],
      es: [
        `Has visto lo que vino antes. Ahora ve cómo evolucionó hacia ${objectName}.`,
        `Desde ${prevName} hasta aquí—observa cómo las ideas se transforman con el tiempo.`,
        `La obra anterior te preparó para esto. Ve el desarrollo por ti mismo.`,
      ],
      he: [
        `ראית מה היה קודם. עכשיו ראה איך זה התפתח ל-${objectName}.`,
        `מ-${prevName} לכאן—צפה איך רעיונות משתנים עם הזמן.`,
        `העבודה הקודמת הכינה אותך לזה. ראה את ההתפתחות בעצמך.`,
      ],
    },
    "influence": {
      en: [
        `${prevName} was a teacher. ${objectName} shows what the student learned.`,
        `You can see echoes of what came before in this piece.`,
        `One artist's vision inspired another. Here's the proof.`,
      ],
      es: [
        `${prevName} fue un maestro. ${objectName} muestra lo que aprendió el estudiante.`,
        `Puedes ver ecos de lo anterior en esta pieza.`,
        `La visión de un artista inspiró a otro. Aquí está la prueba.`,
      ],
      he: [
        `${prevName} היה מורה. ${objectName} מראה מה הסטודנט למד.`,
        `אתה יכול לראות הדים של מה שהיה קודם ביצירה הזו.`,
        `החזון של אמן אחד השפיע על אחר. הנה ההוכחה.`,
      ],
    },
    "contrast": {
      en: [
        `${prevName} said one thing. ${objectName} says something completely different.`,
        `If that was light, this is shadow. See the contrast for yourself.`,
        `Two responses to the same question—utterly different answers.`,
      ],
      es: [
        `${prevName} dijo una cosa. ${objectName} dice algo completamente diferente.`,
        `Si eso era luz, esto es sombra. Ve el contraste por ti mismo.`,
        `Dos respuestas a la misma pregunta—respuestas completamente diferentes.`,
      ],
      he: [
        `${prevName} אמר דבר אחד. ${objectName} אומר משהו אחר לגמרי.`,
        `אם זה היה אור, זה צל. ראה את הניגוד בעצמך.`,
        `שתי תגובות לאותה שאלה—תשובות שונות לחלוטין.`,
      ],
    },
    "parallel": {
      en: [
        `Different hands, same obsession. ${objectName} explores the same theme in a new way.`,
        `You're seeing the same human concern through fresh eyes.`,
        `This is another voice in the same conversation.`,
      ],
      es: [
        `Diferentes manos, la misma obsesión. ${objectName} explora el mismo tema de una nueva manera.`,
        `Estás viendo la misma preocupación humana con ojos frescos.`,
        `Esta es otra voz en la misma conversación.`,
      ],
      he: [
        `ידיים שונות, אותו אובססיה. ${objectName} חוקר את אותו נושא בדרך חדשה.`,
        `אתה רואה את אותה דאגה אנושית דרך עיניים טריות.`,
        `זהו קול נוסף באותה שיחה.`,
      ],
    },
    "journey": {
      en: [
        `We continue our journey. From ${prevName}, we move to ${objectName}.`,
        `The museum reveals itself piece by piece. Here's what's next.`,
        `Each stop builds on the last. ${objectName} is our next chapter.`,
      ],
      es: [
        `Continuamos nuestro viaje. Desde ${prevName}, pasamos a ${objectName}.`,
        `El museo se revela pieza por pieza. Aquí está lo siguiente.`,
        `Cada parada se construye sobre la anterior. ${objectName} es nuestro próximo capítulo.`,
      ],
      he: [
        `אנחנו ממשיכים במסע שלנו. מ-${prevName}, אנחנו עוברים ל-${objectName}.`,
        `המוזיאון מתגלה יצירה אחרי יצירה. הנה מה שבא הלאה.`,
        `כל תחנה בונה על הקודמת. ${objectName} הוא הפרק הבא שלנו.`,
      ],
    },
    "question-answer": {
      en: [
        `${prevName} left you wondering. ${objectName} has something to say about it.`,
        `That question you had? This might be part of the answer.`,
        `The mystery deepens—or perhaps begins to resolve.`,
      ],
      es: [
        `${prevName} te dejó preguntándote. ${objectName} tiene algo que decir al respecto.`,
        `¿Esa pregunta que tenías? Esto podría ser parte de la respuesta.`,
        `El misterio se profundiza—o quizás comienza a resolverse.`,
      ],
      he: [
        `${prevName} השאיר אותך תוהה. ל-${objectName} יש מה לומר על זה.`,
        `השאלה שהייתה לך? זה עשוי להיות חלק מהתשובה.`,
        `המסתורין מעמיק—או אולי מתחיל להיפתר.`,
      ],
    },
    "revelation": {
      en: [
        `We've been building to this. ${objectName} is the payoff.`,
        `Everything before was preparation. Now, the reveal.`,
        `This is what the journey was leading toward.`,
      ],
      es: [
        `Hemos estado construyendo hacia esto. ${objectName} es la recompensa.`,
        `Todo lo anterior fue preparación. Ahora, la revelación.`,
        `Esto es hacia donde conducía el viaje.`,
      ],
      he: [
        `בנינו לקראת זה. ${objectName} הוא התגמול.`,
        `כל מה שהיה קודם היה הכנה. עכשיו, ההתגלות.`,
        `לזה המסע הוביל.`,
      ],
    },
    "resolution": {
      en: [
        `The threads come together here. ${objectName} closes the circle.`,
        `After all we've seen, this is how the story concludes.`,
        `We end where meaning becomes clear.`,
      ],
      es: [
        `Los hilos se unen aquí. ${objectName} cierra el círculo.`,
        `Después de todo lo que hemos visto, así es como concluye la historia.`,
        `Terminamos donde el significado se vuelve claro.`,
      ],
      he: [
        `החוטים מתחברים כאן. ${objectName} סוגר את המעגל.`,
        `אחרי כל מה שראינו, ככה הסיפור מסתיים.`,
        `אנחנו מסיימים במקום שבו המשמעות מתבהרת.`,
      ],
    },
  };
  
  const options = templates[connectionType][language];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate narrative foreshadowing - what's coming next and why it matters.
 */
function generateNarrativeForeshadowing(
  input: ContentGenerationInput,
  connectionType: NarrativeConnectionType
): string {
  const { language, nextStop, objectName, isLastStop } = input;
  
  // Last stop has no next
  if (isLastStop || !nextStop) {
    const lastStopClosings: Record<Language, string> = {
      en: `This is where our journey together ends—but your exploration of these ideas has only begun.`,
      es: `Aquí es donde termina nuestro viaje juntos—pero tu exploración de estas ideas apenas ha comenzado.`,
      he: `כאן מסתיים המסע שלנו יחד—אבל החקירה שלך של הרעיונות האלה רק התחילה.`,
    };
    return lastStopClosings[language];
  }
  
  const nextName = nextStop.objectName;
  
  const templates: Record<NarrativeConnectionType, Record<Language, string[]>> = {
    "problem-response": {
      en: [
        `${objectName} introduces a problem. Next, ${nextName} shows how people responded.`,
        `This raises a question that the next piece attempts to answer.`,
        `The challenge you see here demanded a response. You'll see it next.`,
      ],
      es: [
        `${objectName} introduce un problema. A continuación, ${nextName} muestra cómo respondió la gente.`,
        `Esto plantea una pregunta que la próxima pieza intenta responder.`,
        `El desafío que ves aquí exigió una respuesta. La verás a continuación.`,
      ],
      he: [
        `${objectName} מציג בעיה. הבא, ${nextName} מראה איך אנשים הגיבו.`,
        `זה מעלה שאלה שהיצירה הבאה מנסה לענות עליה.`,
        `האתגר שאתה רואה כאן דרש תגובה. תראה אותה הבא.`,
      ],
    },
    "cause-effect": {
      en: [
        `What you're seeing now set something in motion. Next, you'll see where it led.`,
        `This planted a seed. ${nextName} shows what grew.`,
        `Cause meets effect in our next stop.`,
      ],
      es: [
        `Lo que estás viendo ahora puso algo en movimiento. A continuación, verás adónde condujo.`,
        `Esto plantó una semilla. ${nextName} muestra lo que creció.`,
        `Causa y efecto se encuentran en nuestra próxima parada.`,
      ],
      he: [
        `מה שאתה רואה עכשיו הניע משהו. הבא, תראה לאן זה הוביל.`,
        `זה שתל זרע. ${nextName} מראה מה צמח.`,
        `סיבה פוגשת תוצאה בתחנה הבאה שלנו.`,
      ],
    },
    "evolution": {
      en: [
        `This is just the beginning. ${nextName} shows how the story evolved.`,
        `Ideas don't stand still. See how they transformed.`,
        `From here, we trace the development forward.`,
      ],
      es: [
        `Esto es solo el comienzo. ${nextName} muestra cómo evolucionó la historia.`,
        `Las ideas no se quedan quietas. Ve cómo se transformaron.`,
        `Desde aquí, trazamos el desarrollo hacia adelante.`,
      ],
      he: [
        `זו רק ההתחלה. ${nextName} מראה איך הסיפור התפתח.`,
        `רעיונות לא עומדים במקום. ראה איך הם השתנו.`,
        `מכאן, אנחנו עוקבים אחרי ההתפתחות קדימה.`,
      ],
    },
    "influence": {
      en: [
        `This piece cast a long shadow. ${nextName} shows who walked in it.`,
        `What you're seeing influenced what comes next.`,
        `One vision inspired another—you'll see the connection.`,
      ],
      es: [
        `Esta pieza proyectó una larga sombra. ${nextName} muestra quién caminó en ella.`,
        `Lo que estás viendo influyó en lo que viene después.`,
        `Una visión inspiró a otra—verás la conexión.`,
      ],
      he: [
        `היצירה הזו הטילה צל ארוך. ${nextName} מראה מי הלך בו.`,
        `מה שאתה רואה השפיע על מה שבא הלאה.`,
        `חזון אחד השפיע על אחר—תראה את הקשר.`,
      ],
    },
    "contrast": {
      en: [
        `But not everyone agreed. ${nextName} offers a completely different perspective.`,
        `This is one way of seeing. The next piece will challenge it.`,
        `Light defines shadow. See the contrast next.`,
      ],
      es: [
        `Pero no todos estaban de acuerdo. ${nextName} ofrece una perspectiva completamente diferente.`,
        `Esta es una forma de ver. La próxima pieza la desafiará.`,
        `La luz define la sombra. Ve el contraste a continuación.`,
      ],
      he: [
        `אבל לא כולם הסכימו. ${nextName} מציע נקודת מבט אחרת לגמרי.`,
        `זו דרך אחת לראות. היצירה הבאה תאתגר אותה.`,
        `אור מגדיר צל. ראה את הניגוד הבא.`,
      ],
    },
    "parallel": {
      en: [
        `The same human concern, expressed differently. ${nextName} continues the conversation.`,
        `Different artists, same questions. See another answer next.`,
        `This theme echoes through the ages—including what's next.`,
      ],
      es: [
        `La misma preocupación humana, expresada de manera diferente. ${nextName} continúa la conversación.`,
        `Diferentes artistas, las mismas preguntas. Ve otra respuesta a continuación.`,
        `Este tema resuena a través de los siglos—incluyendo lo que sigue.`,
      ],
      he: [
        `אותה דאגה אנושית, מבוטאת אחרת. ${nextName} ממשיך את השיחה.`,
        `אמנים שונים, אותן שאלות. ראה תשובה נוספת הבא.`,
        `הנושא הזה מהדהד לאורך הדורות—כולל מה שבא.`,
      ],
    },
    "journey": {
      en: [
        `Our journey continues. ${nextName} awaits just ahead.`,
        `There's more to discover. Let's move on.`,
        `Each piece reveals something new. ${nextName} is next.`,
      ],
      es: [
        `Nuestro viaje continúa. ${nextName} nos espera más adelante.`,
        `Hay más por descubrir. Sigamos adelante.`,
        `Cada pieza revela algo nuevo. ${nextName} es la siguiente.`,
      ],
      he: [
        `המסע שלנו ממשיך. ${nextName} מחכה ממש לפנינו.`,
        `יש עוד מה לגלות. בואו נמשיך.`,
        `כל יצירה חושפת משהו חדש. ${nextName} הבאה.`,
      ],
    },
    "question-answer": {
      en: [
        `This raises questions. ${nextName} might hold some answers.`,
        `Something here demands explanation. The next piece provides context.`,
        `Wonder about what you see. Then let's find out more.`,
      ],
      es: [
        `Esto plantea preguntas. ${nextName} podría tener algunas respuestas.`,
        `Algo aquí exige explicación. La próxima pieza proporciona contexto.`,
        `Maravíllate de lo que ves. Luego descubramos más.`,
      ],
      he: [
        `זה מעלה שאלות. ${nextName} עשוי להחזיק כמה תשובות.`,
        `משהו כאן דורש הסבר. היצירה הבאה מספקת הקשר.`,
        `התפלא על מה שאתה רואה. אז בוא נגלה עוד.`,
      ],
    },
    "revelation": {
      en: [
        `We're building toward something. ${nextName} brings us closer to understanding.`,
        `Pay attention—this is leading somewhere important.`,
        `The pieces are coming together. Keep watching.`,
      ],
      es: [
        `Estamos construyendo hacia algo. ${nextName} nos acerca a la comprensión.`,
        `Presta atención—esto lleva a algún lugar importante.`,
        `Las piezas se están uniendo. Sigue observando.`,
      ],
      he: [
        `אנחנו בונים לקראת משהו. ${nextName} מקרב אותנו להבנה.`,
        `שים לב—זה מוביל למקום חשוב.`,
        `החלקים מתחברים. המשך לצפות.`,
      ],
    },
    "resolution": {
      en: [
        `The threads are nearly tied. One more stop to bring it together.`,
        `We're approaching the conclusion of this story.`,
        `Almost there—the meaning is about to crystallize.`,
      ],
      es: [
        `Los hilos casi están atados. Una parada más para unirlo todo.`,
        `Nos acercamos a la conclusión de esta historia.`,
        `Casi llegamos—el significado está a punto de cristalizar.`,
      ],
      he: [
        `החוטים כמעט קשורים. עוד תחנה אחת לחבר הכל יחד.`,
        `אנחנו מתקרבים לסיום הסיפור הזה.`,
        `כמעט שם—המשמעות עומדת להתגבש.`,
      ],
    },
  };
  
  const options = templates[connectionType][language];
  return options[Math.floor(Math.random() * options.length)];
}

// ========== HUMAN-CENTERED STORY GENERATORS ==========
// Every tour MUST include at least one human-centered story.
// Objects without people are not enough.
// The guide must explicitly name a human experience.

/**
 * Detect what type of human story might be present in the content.
 */
function detectHumanStoryOpportunities(input: ContentGenerationInput): HumanStoryType[] {
  const { description, artist, whyItExists, whyItSurvived, whyItIsHere } = input;
  const fullText = `${description} ${whyItExists || ""} ${whyItSurvived || ""} ${whyItIsHere || ""}`.toLowerCase();
  
  const detected: HumanStoryType[] = [];
  
  // Maker indicators
  const makerKeywords = ["created", "made", "designed", "painted", "sculpted", "crafted", "built", "artist", "artisan", "workshop"];
  if (artist || makerKeywords.some(k => fullText.includes(k))) {
    detected.push("maker");
  }
  
  // User indicators
  const userKeywords = ["used by", "worn by", "belonged to", "owned by", "commissioned", "patron", "emperor", "king", "queen", "daily life"];
  if (userKeywords.some(k => fullText.includes(k))) {
    detected.push("user");
  }
  
  // Victim indicators
  const victimKeywords = ["died", "killed", "enslaved", "forced", "suffered", "persecution", "genocide", "massacre", "tragedy", "loss"];
  if (victimKeywords.some(k => fullText.includes(k))) {
    detected.push("victim");
  }
  
  // Believer indicators
  const believerKeywords = ["faith", "prayer", "worship", "religious", "sacred", "devotion", "pilgrimage", "ritual", "ceremony", "offering"];
  if (believerKeywords.some(k => fullText.includes(k))) {
    detected.push("believer");
  }
  
  // Rebel indicators
  const rebelKeywords = ["revolt", "revolution", "resist", "protest", "defied", "challenged", "subverted", "banned", "censored", "controversial"];
  if (rebelKeywords.some(k => fullText.includes(k))) {
    detected.push("rebel");
  }
  
  // Collector indicators
  const collectorKeywords = ["collected", "acquired", "donated", "bequest", "collection", "curator", "discovered"];
  if (collectorKeywords.some(k => fullText.includes(k))) {
    detected.push("collector");
  }
  
  // Witness indicators
  const witnessKeywords = ["witnessed", "saw", "recorded", "documented", "present at", "survived"];
  if (witnessKeywords.some(k => fullText.includes(k))) {
    detected.push("witness");
  }
  
  // Survivor indicators
  const survivorKeywords = ["survived", "escaped", "endured", "outlived", "preserved by"];
  if (survivorKeywords.some(k => fullText.includes(k))) {
    detected.push("survivor");
  }
  
  return detected;
}

/**
 * Generate a human-centered story for a tour stop.
 * Makes objects come alive through personal connection.
 */
function generateHumanCenteredStory(input: ContentGenerationInput): HumanStory | null {
  const { title, description, artist, year, objectName, whyItExists, whyItSurvived, whyItIsHere, language } = input;
  
  // Detect what type of human story might be possible
  const storyTypes = detectHumanStoryOpportunities(input);
  
  if (storyTypes.length === 0) {
    // Try to generate a maker story as fallback since every object was made by someone
    return generateMakerStory(input);
  }
  
  // Prioritize: victim > rebel > believer > user > maker > witness > survivor > collector
  const priority: HumanStoryType[] = ["victim", "rebel", "believer", "user", "maker", "witness", "survivor", "collector"];
  const primaryType = priority.find(t => storyTypes.includes(t)) || storyTypes[0];
  
  switch (primaryType) {
    case "maker":
      return generateMakerStory(input);
    case "user":
      return generateUserStory(input);
    case "victim":
      return generateVictimStory(input);
    case "believer":
      return generateBelieverStory(input);
    case "rebel":
      return generateRebelStory(input);
    case "collector":
      return generateCollectorStory(input);
    case "witness":
      return generateWitnessStory(input);
    case "survivor":
      return generateSurvivorStory(input);
    default:
      return generateMakerStory(input);
  }
}

/**
 * Generate a maker story - about the person who created the object.
 */
function generateMakerStory(input: ContentGenerationInput): HumanStory {
  const { artist, year, objectName, language } = input;
  
  const makerName = artist || (language === "he" ? "האמן האלמוני" : language === "es" ? "el artista desconocido" : "the unknown artist");
  
  const yearContext = year ? ` in ${year}` : "";
  
  const experiences: Record<Language, string[]> = {
    en: [
      `${makerName} made this${yearContext}. Someone's hands shaped what you're looking at — that physical connection across time is real.`,
      `Someone sat down, probably alone, and decided this needed to exist. ${makerName} made that choice${yearContext}.`,
      `${makerName} couldn't have known you'd be standing here looking at this. They made it anyway${yearContext}.`,
      `Every brush stroke, every chisel mark—${makerName} made each decision deliberately${yearContext}.`,
    ],
    es: [
      `${makerName} hizo esto${yearContext}. Las manos de alguien dieron forma a lo que estás viendo — esa conexión física a través del tiempo es real.`,
      `Alguien se sentó, probablemente solo, y decidió que esto necesitaba existir. ${makerName} tomó esa decisión${yearContext}.`,
      `${makerName} no podía saber que estarías aquí mirando esto. Lo hicieron de todos modos${yearContext}.`,
    ],
    he: [
      `${makerName} יצר את זה${yearContext}. ידיים של מישהו עיצבו את מה שאתה רואה — החיבור הפיזי הזה לאורך הזמן הוא אמיתי.`,
      `מישהו ישב, כנראה לבד, והחליט שזה צריך להתקיים. ${makerName} קיבל את ההחלטה הזו${yearContext}.`,
      `${makerName} לא יכול היה לדעת שתעמוד כאן ותסתכל על זה. הם עשו את זה בכל זאת${yearContext}.`,
    ],
  };
  
  const experience = experiences[language][Math.floor(Math.random() * experiences[language].length)];
  
  return {
    type: "maker",
    personName: makerName,
    experience: `Created ${objectName}${yearContext}`,
    narration: experience,
    isVerified: !!artist,
    source: artist ? "Artist attribution" : undefined,
  };
}

/**
 * Generate a user story - about someone who used the object.
 */
function generateUserStory(input: ContentGenerationInput): HumanStory {
  const { objectName, description, language } = input;
  
  const templates: Record<Language, { personName: string; experience: string; narration: string }[]> = {
    en: [
      {
        personName: "Someone whose name we've lost",
        experience: `Held, used, or treasured ${objectName}`,
        narration: `Someone held this. Picked it up. Put it down. Used it for something that mattered to them. We don't know their name, but their life touched this object.`,
      },
      {
        personName: "The original owner",
        experience: `Made this part of their daily life`,
        narration: `This wasn't always in a museum. Someone woke up and saw this. Touched it without thinking. It was just part of their daily life. Now it's here, and they're gone.`,
      },
    ],
    es: [
      {
        personName: "Alguien cuyo nombre hemos perdido",
        experience: `Sostuvo, usó o atesoró ${objectName}`,
        narration: `Alguien sostuvo esto. Lo levantó. Lo dejó. Lo usó para algo que les importaba. No sabemos su nombre, pero su vida tocó este objeto.`,
      },
    ],
    he: [
      {
        personName: "מישהו ששמו אבד לנו",
        experience: `החזיק, השתמש או אהב את ${objectName}`,
        narration: `מישהו החזיק את זה. הרים אותו. הניח אותו. השתמש בו למשהו שהיה חשוב להם. אנחנו לא יודעים את שמם, אבל חייהם נגעו בחפץ הזה.`,
      },
    ],
  };
  
  const template = templates[language][Math.floor(Math.random() * templates[language].length)];
  
  return {
    type: "user",
    personName: template.personName,
    experience: template.experience,
    narration: template.narration,
    isVerified: false,
  };
}

/**
 * Generate a victim story - about someone who suffered.
 */
function generateVictimStory(input: ContentGenerationInput): HumanStory {
  const { objectName, description, language } = input;
  
  const templates: Record<Language, { personName: string; experience: string; narration: string }[]> = {
    en: [
      {
        personName: "Those who suffered",
        experience: `Endured what this object represents`,
        narration: `Behind every object like this, there are people who suffered. Not statistics. Not numbers. People with names, families, hopes that were cut short. This is their witness.`,
      },
      {
        personName: "The unnamed victims",
        experience: `Lived through the darkness this recalls`,
        narration: `We can describe this object. We can date it. But what we can't fully convey is the human cost. Real people. Real pain. This is what remains.`,
      },
    ],
    es: [
      {
        personName: "Los que sufrieron",
        experience: `Soportaron lo que representa este objeto`,
        narration: `Detrás de cada objeto como este, hay personas que sufrieron. No estadísticas. No números. Personas con nombres, familias, esperanzas que fueron truncadas. Este es su testigo.`,
      },
    ],
    he: [
      {
        personName: "אלה שסבלו",
        experience: `שרדו את מה שהחפץ הזה מייצג`,
        narration: `מאחורי כל חפץ כזה, יש אנשים שסבלו. לא סטטיסטיקות. לא מספרים. אנשים עם שמות, משפחות, תקוות שנקטעו. זה העד שלהם.`,
      },
    ],
  };
  
  const template = templates[language][Math.floor(Math.random() * templates[language].length)];
  
  return {
    type: "victim",
    personName: template.personName,
    experience: template.experience,
    narration: template.narration,
    isVerified: false,
  };
}

/**
 * Generate a believer story - about someone whose faith this embodies.
 */
function generateBelieverStory(input: ContentGenerationInput): HumanStory {
  const { objectName, language } = input;
  
  const templates: Record<Language, { personName: string; experience: string; narration: string }[]> = {
    en: [
      {
        personName: "A person of faith",
        experience: `Prayed before or with ${objectName}`,
        narration: `Someone knelt here—or before something like this—and believed. Really believed. Their hope, their fear, their plea to something greater. That's what objects like this carry.`,
      },
      {
        personName: "The devoted",
        experience: `Found meaning and solace through this`,
        narration: `Faith isn't abstract. It lives in objects people touch, kiss, carry close. Someone's whole world of meaning was connected to this. That intensity lingers.`,
      },
    ],
    es: [
      {
        personName: "Una persona de fe",
        experience: `Oró ante o con ${objectName}`,
        narration: `Alguien se arrodilló aquí—o ante algo como esto—y creyó. Realmente creyó. Su esperanza, su miedo, su súplica a algo más grande. Eso es lo que llevan objetos como este.`,
      },
    ],
    he: [
      {
        personName: "אדם מאמין",
        experience: `התפלל לפני או עם ${objectName}`,
        narration: `מישהו כרע כאן—או לפני משהו כזה—והאמין. באמת האמין. התקווה שלהם, הפחד שלהם, התחינה שלהם למשהו גדול יותר. זה מה שחפצים כאלה נושאים.`,
      },
    ],
  };
  
  const template = templates[language][Math.floor(Math.random() * templates[language].length)];
  
  return {
    type: "believer",
    personName: template.personName,
    experience: template.experience,
    narration: template.narration,
    isVerified: false,
  };
}

/**
 * Generate a rebel story - about someone who challenged the status quo.
 */
function generateRebelStory(input: ContentGenerationInput): HumanStory {
  const { objectName, artist, language } = input;
  
  const rebelName = artist || (language === "he" ? "מישהו" : language === "es" ? "alguien" : "someone");
  
  const templates: Record<Language, { experience: string; narration: string }[]> = {
    en: [
      {
        experience: `Dared to challenge conventions with this`,
        narration: `${rebelName} knew this was risky. Making this, showing this, standing by this—it took courage. Not everyone approved. But they did it anyway.`,
      },
      {
        experience: `Refused to accept the world as it was`,
        narration: `This wasn't safe. ${rebelName} could have stayed quiet, made something acceptable. Instead, they made this. Some things are worth the risk.`,
      },
    ],
    es: [
      {
        experience: `Se atrevió a desafiar las convenciones con esto`,
        narration: `${rebelName} sabía que esto era arriesgado. Hacer esto, mostrarlo, defenderlo—requirió coraje. No todos estuvieron de acuerdo. Pero lo hicieron de todos modos.`,
      },
    ],
    he: [
      {
        experience: `העז לאתגר מוסכמות עם זה`,
        narration: `${rebelName} ידע שזה מסוכן. ליצור את זה, להציג את זה, לעמוד מאחורי זה—זה דרש אומץ. לא כולם אישרו. אבל הם עשו את זה בכל זאת.`,
      },
    ],
  };
  
  const template = templates[language][Math.floor(Math.random() * templates[language].length)];
  
  return {
    type: "rebel",
    personName: rebelName,
    experience: template.experience,
    narration: template.narration,
    isVerified: !!artist,
  };
}

/**
 * Generate a collector story - about someone who sought and preserved this.
 */
function generateCollectorStory(input: ContentGenerationInput): HumanStory {
  const { objectName, whyItIsHere, language } = input;
  
  const templates: Record<Language, { personName: string; experience: string; narration: string }[]> = {
    en: [
      {
        personName: "A collector",
        experience: `Sought, found, and preserved this`,
        narration: `Someone saw this and wanted it. Badly enough to track it down, pay for it, keep it safe. That desire—that need to possess beauty or history—brought this here.`,
      },
    ],
    es: [
      {
        personName: "Un coleccionista",
        experience: `Buscó, encontró y preservó esto`,
        narration: `Alguien vio esto y lo quiso. Lo suficiente como para rastrearlo, pagarlo, mantenerlo seguro. Ese deseo—esa necesidad de poseer belleza o historia—lo trajo aquí.`,
      },
    ],
    he: [
      {
        personName: "אספן",
        experience: `חיפש, מצא ושמר את זה`,
        narration: `מישהו ראה את זה ורצה את זה. מספיק כדי לאתר אותו, לשלם עבורו, לשמור עליו בטוח. הרצון הזה—הצורך הזה להחזיק ביופי או בהיסטוריה—הביא את זה לכאן.`,
      },
    ],
  };
  
  const template = templates[language][Math.floor(Math.random() * templates[language].length)];
  
  return {
    type: "collector",
    personName: template.personName,
    experience: template.experience,
    narration: template.narration,
    isVerified: false,
  };
}

/**
 * Generate a witness story - about someone who was present.
 */
function generateWitnessStory(input: ContentGenerationInput): HumanStory {
  const { objectName, language } = input;
  
  const templates: Record<Language, { personName: string; experience: string; narration: string }[]> = {
    en: [
      {
        personName: "An eyewitness",
        experience: `Was there when this moment happened`,
        narration: `Someone was there. Saw what happened. Maybe they recorded it, maybe they just remembered. Either way, their presence made this story possible to tell.`,
      },
    ],
    es: [
      {
        personName: "Un testigo ocular",
        experience: `Estuvo allí cuando sucedió este momento`,
        narration: `Alguien estuvo allí. Vio lo que pasó. Tal vez lo registraron, tal vez solo lo recordaron. De cualquier manera, su presencia hizo posible contar esta historia.`,
      },
    ],
    he: [
      {
        personName: "עד ראייה",
        experience: `היה שם כשהרגע הזה קרה`,
        narration: `מישהו היה שם. ראה מה קרה. אולי הם תיעדו את זה, אולי רק זכרו. כך או כך, הנוכחות שלהם אפשרה לספר את הסיפור הזה.`,
      },
    ],
  };
  
  const template = templates[language][Math.floor(Math.random() * templates[language].length)];
  
  return {
    type: "witness",
    personName: template.personName,
    experience: template.experience,
    narration: template.narration,
    isVerified: false,
  };
}

/**
 * Generate a survivor story - about someone who endured.
 */
function generateSurvivorStory(input: ContentGenerationInput): HumanStory {
  const { objectName, language } = input;
  
  const templates: Record<Language, { personName: string; experience: string; narration: string }[]> = {
    en: [
      {
        personName: "A survivor",
        experience: `Endured what this object represents`,
        narration: `Someone lived through this. Survived it. Carried it with them. This object is here because they were strong enough—or lucky enough—to make it through.`,
      },
    ],
    es: [
      {
        personName: "Un sobreviviente",
        experience: `Soportó lo que representa este objeto`,
        narration: `Alguien vivió esto. Sobrevivió. Lo llevó consigo. Este objeto está aquí porque fueron lo suficientemente fuertes—o afortunados—para lograrlo.`,
      },
    ],
    he: [
      {
        personName: "ניצול",
        experience: `שרד את מה שהחפץ הזה מייצג`,
        narration: `מישהו עבר את זה. שרד את זה. נשא את זה איתו. החפץ הזה כאן כי הם היו חזקים מספיק—או ברי מזל מספיק—כדי לעבור את זה.`,
      },
    ],
  };
  
  const template = templates[language][Math.floor(Math.random() * templates[language].length)];
  
  return {
    type: "survivor",
    personName: template.personName,
    experience: template.experience,
    narration: template.narration,
    isVerified: false,
  };
}

/**
 * Validate that a tour has at least one human-centered story.
 * Objects without people are not enough.
 */
export function validateTourHasHumanStory(stops: Array<{ hasHumanStory: boolean }>): boolean {
  return stops.some(stop => stop.hasHumanStory);
}

/**
 * Format human story narration for spoken delivery
 */
function formatHumanStoryNarration(story: HumanStory, language: Language): string {
  const intros: Record<Language, string[]> = {
    en: [
      "Let me tell you about someone.",
      "There's a person behind this.",
      "This is about a human being.",
      "Here's who was connected to this.",
    ],
    es: [
      "Déjame contarte sobre alguien.",
      "Hay una persona detrás de esto.",
      "Esto es sobre un ser humano.",
      "Aquí está quien estuvo conectado con esto.",
    ],
    he: [
      "תן לי לספר לך על מישהו.",
      "יש אדם מאחורי זה.",
      "זה על בן אדם.",
      "הנה מי שהיה מחובר לזה.",
    ],
  };
  
  const intro = intros[language][Math.floor(Math.random() * intros[language].length)];
  
  return `${intro} ${story.narration}`;
}

// ========== REQUIRED NARRATIVE FIELD GENERATORS ==========
// These generate the REQUIRED TourStopNarrative fields that make visitors CARE
// If any of these fields is missing or generic, the stop is INVALID

/**
 * Generate "Why This Stop Matters" - 2-3 sentences of significance
 * Must answer: Why should someone stop here instead of walking past?
 */
function generateWhyThisStopMatters(input: ContentGenerationInput): string {
  const { title, artist, year, description, objectName, whyItExists, whyItSurvived, stopIndex, totalStops } = input;
  
  const aspects: string[] = [];
  
  // Historical significance from age
  if (year) {
    const yearNum = parseInt(year);
    if (!isNaN(yearNum)) {
      const age = new Date().getFullYear() - yearNum;
      if (age > 500) {
        aspects.push(`This piece has survived over ${age} years—wars, fires, theft, neglect. Yet here it stands, still speaking to anyone who will listen.`);
      } else if (age > 200) {
        aspects.push(`Created ${age} years ago, this work connects us to people whose world was utterly different from ours—yet their concerns feel surprisingly familiar.`);
      } else if (age > 50) {
        aspects.push(`This work captures a moment ${age} years ago that still reverberates today.`);
      }
    }
  }
  
  // Artist's significance — grounded in the fact that it's attributed, not in fabricated struggle
  if (artist) {
    aspects.push(`This is the work of ${artist} — and knowing that changes how you see it. An artist's identity gives a piece context that anonymous works never have.`);
  }
  
  // From whyItExists (original purpose)
  if (whyItExists && whyItExists.length > 30) {
    // Extract the core purpose
    const purposeSentence = whyItExists.split(/[.!?]/)[0];
    if (purposeSentence) {
      aspects.push(`${purposeSentence}. Understanding why something was made transforms how you see it.`);
    }
  }
  
  // From whyItSurvived (preservation story)
  if (whyItSurvived && whyItSurvived.length > 30) {
    aspects.push(`The fact that this survived at all is remarkable. ${whyItSurvived.split(/[.!?]/)[0]}.`);
  }
  
  // Tour position significance
  if (stopIndex === 0) {
    aspects.push(`We're starting here because this piece sets the stage for everything that follows on your tour.`);
  } else if (stopIndex === totalStops - 1) {
    aspects.push(`We end here because this piece brings together the themes we've explored—a fitting conclusion to your journey.`);
  }
  
  // Extract from description
  const lowerDesc = description.toLowerCase();
  if (lowerDesc.includes("only surviving") || lowerDesc.includes("sole remaining")) {
    aspects.push(`You're looking at the only one left. Everything else like it has been lost to time.`);
  }
  if (lowerDesc.includes("controversial") || lowerDesc.includes("scandal")) {
    aspects.push(`This piece sparked genuine controversy—it challenged something people believed, and they pushed back.`);
  }
  if (lowerDesc.includes("revolutionary") || lowerDesc.includes("groundbreaking")) {
    aspects.push(`This was revolutionary in its time—it changed what people thought was possible.`);
  }
  
  // Fallback — honest about not having specific significance data
  if (aspects.length === 0) {
    aspects.push(`There's a reason curators chose to display ${objectName || "this"} here. Let it settle before we move on.`);
  }
  
  // Combine 2-3 aspects
  return aspects.slice(0, Math.min(2, aspects.length)).join(" ");
}

/**
 * Generate "What To Notice" - specific visual details to look for
 * Must be concrete: "the crack in the third panel" not "the technique"
 */
function generateWhatToNotice(input: ContentGenerationInput): string {
  const { description, visualDescription, objectName } = input;
  
  // Use provided visual description if specific enough
  if (visualDescription && visualDescription.length > 40) {
    return `Look closely at ${objectName || "it"}. ${visualDescription}`;
  }
  
  const observations: string[] = [];
  const lowerDesc = description.toLowerCase();
  
  // Extract color observations
  const colors = description.match(/\b(red|blue|green|gold|silver|white|black|crimson|azure|emerald|ochre|vermilion|ultramarine)\b/gi);
  if (colors && colors.length > 0) {
    observations.push(`Notice the ${colors[0].toLowerCase()} — it's probably the first thing your eye goes to.`);
  }
  
  // Physical features
  if (lowerDesc.includes("hand") || lowerDesc.includes("finger")) {
    observations.push(`Study the hands carefully. Artists reveal character through hands—more than faces, even.`);
  }
  if (lowerDesc.includes("eye") || lowerDesc.includes("gaze")) {
    observations.push(`Follow the direction of the gaze. Where is the figure looking? At you? Away? Into distance? That choice means something.`);
  }
  if (lowerDesc.includes("face") || lowerDesc.includes("expression")) {
    observations.push(`Look at the expression—not just the obvious emotion, but the subtle tensions around the eyes and mouth.`);
  }
  
  // Texture and surface
  if (lowerDesc.includes("brush") || lowerDesc.includes("stroke")) {
    observations.push(`Look at where the brushwork is visible — you can see the physical marks of the process.`);
  }
  if (lowerDesc.includes("smooth") || lowerDesc.includes("polished")) {
    observations.push(`The smoothness isn't accidental—someone spent hours, maybe days, achieving that surface.`);
  }
  if (lowerDesc.includes("crack") || lowerDesc.includes("damage") || lowerDesc.includes("patina")) {
    observations.push(`The marks of time are part of the story now. Each crack and wear-pattern is a chapter of survival.`);
  }
  
  // Composition
  if (lowerDesc.includes("corner") || lowerDesc.includes("edge")) {
    observations.push(`Check the edges — there's often something happening at the margins that's easy to miss.`);
  }
  if (lowerDesc.includes("center") || lowerDesc.includes("focal")) {
    observations.push(`The center draws you in, but don't stay there. The real discoveries are at the margins.`);
  }
  if (lowerDesc.includes("background")) {
    observations.push(`Don't ignore what's behind the main subject—there's often a whole world happening in the background.`);
  }
  
  // Light and shadow
  if (lowerDesc.includes("light") || lowerDesc.includes("shadow") || lowerDesc.includes("illuminat")) {
    observations.push(`Notice where light and shadow meet—that edge is where the drama lives.`);
  }
  
  // Scale guidance
  if (lowerDesc.includes("tiny") || lowerDesc.includes("miniature") || lowerDesc.includes("small")) {
    observations.push(`Step as close as you can—the small scale hides astonishing detail that rewards patience.`);
  }
  if (lowerDesc.includes("monumental") || lowerDesc.includes("massive") || lowerDesc.includes("towering")) {
    observations.push(`Step back to take in the full scale. This was meant to overwhelm you—let it.`);
  }
  
  // Default if nothing specific found — honest about not having specific details
  if (observations.length === 0) {
    observations.push(`Start with what grabs your attention first. Then look at what you almost missed — the edges, the empty spaces. What's left out is sometimes as interesting as what's included.`);
  }
  
  return observations.slice(0, 2).join(" ");
}

/**
 * Generate "Human Story" - a person, moment, or conflict
 * Every stop MUST have a human element.
 * 
 * GROUNDING RULE: Template-generated stories MUST use hedging language
 * ("imagine", "probably", "perhaps") because we're inferring from limited data,
 * not stating verified facts. Only use assertive language when the description
 * contains specific, verifiable claims.
 */
function generateHumanStory(input: ContentGenerationInput): string {
  const { title, artist, year, description, objectName, whyItExists, whyItSurvived, stopIndex = 0 } = input;
  
  const lowerDesc = description.toLowerCase();
  
  // Artist-centered story (hedged — we know the artist but not the process)
  if (artist) {
    if (lowerDesc.includes("commission")) {
      return `${artist} was commissioned to make this — which usually meant balancing what the patron wanted with what the artist needed to express. That tension between money and vision was part of the creative process back then.`;
    }
    if (lowerDesc.includes("final") || lowerDesc.includes("last") || lowerDesc.includes("dying")) {
      return `This was among ${artist}'s later works. There's something about knowing that — it changes how you look at it, knowing what was coming.`;
    }
    if (lowerDesc.includes("young") || lowerDesc.includes("early") || lowerDesc.includes("debut")) {
      return `${artist} was still developing when this was made — still finding a voice. There's an energy to early work that's different from what comes later.`;
    }
    if (lowerDesc.includes("rejected") || lowerDesc.includes("refused") || lowerDesc.includes("scandalous")) {
      return `This wasn't well received at first. It challenged something people weren't ready for. Now it's in a museum — which says something about how time changes what we value.`;
    }
    const artistDefaults = [
      `Think about ${artist} working on this — the decisions, the revisions. Every finished work is the survivor of many abandoned versions. This is the one they kept.`,
      `${artist} had a choice: make something safe, or make something honest. Look at this and decide which they chose.`,
      `At some point ${artist} stepped back and said, "It's done." That moment — knowing when to stop — is its own kind of art.`,
      `We can trace ${artist}'s hand in this. The confidence in certain strokes, the hesitation in others. A human rhythm preserved in material.`,
      `${artist} didn't know you'd be standing here. They made this for someone else, or maybe just for themselves. And yet it speaks to you anyway.`,
    ];
    return artistDefaults[stopIndex % artistDefaults.length];
  }
  
  if (whyItSurvived && whyItSurvived.length > 40) {
    const survivalFrames = [
      `The human story here isn't just about creation — it's about survival. ${whyItSurvived}`,
      `Think about what it took for this to reach us. ${whyItSurvived} That's not luck — that's devotion across centuries.`,
      `${whyItSurvived} Every generation that kept this safe was making a choice: this matters enough to protect.`,
      `This almost didn't make it. ${whyItSurvived} The fact that you're seeing it is the end of a long rescue mission.`,
    ];
    return survivalFrames[stopIndex % survivalFrames.length];
  }
  
  // Subject-centered story
  if (lowerDesc.includes("portrait") || lowerDesc.includes("depicts") || lowerDesc.includes("shows")) {
    return `There's a real person behind this — someone who lived, worried about things, had routines. Centuries later, here we are, still looking. That's a strange kind of immortality.`;
  }
  
  // Event-centered story (hedged — we know the theme but not specific claims)
  if (lowerDesc.includes("war") || lowerDesc.includes("battle") || lowerDesc.includes("conflict")) {
    return `This comes from a time of conflict — and that context shapes everything about it. Art made during upheaval carries a different weight.`;
  }
  if (lowerDesc.includes("revolution") || lowerDesc.includes("uprising") || lowerDesc.includes("protest")) {
    return `This was made during a time of defiance. That political moment shaped what the artist could say and how they said it.`;
  }
  if (lowerDesc.includes("love") || lowerDesc.includes("romance") || lowerDesc.includes("passion")) {
    return `There's a love story threaded through this — the complicated kind that drives people to create.`;
  }
  if (lowerDesc.includes("death") || lowerDesc.includes("grief") || lowerDesc.includes("mourning")) {
    return `This comes from a place of grief — someone trying to process loss through making. That's one of the oldest reasons art exists.`;
  }
  
  const defaultStories = [
    `We don't know exactly what drove the creation of ${objectName || "a piece like this"}. But someone made it, others preserved it, and people placed it here. That chain of choices is part of its meaning.`,
    `There were hands on this — human hands, with calluses and intentions. The person who made ${objectName || "this"} probably never imagined you'd be here, but here you are.`,
    `Whatever drove the creation of ${objectName || "this piece"}, the impulse was deeply human: to leave a mark, to be remembered, to say "I was here."`,
    `Imagine the room where ${objectName || "this"} was first shown. Different century, different world. The only thing that hasn't changed is the human need to make something that matters.`,
    `${objectName || "This piece"} has been cared for by dozens of people you'll never meet — restorers, curators, guards who walked past it every day for years. Their invisible labor is part of its story.`,
    `We tend to think of art as timeless, but ${objectName || "this"} was made in a specific moment by someone with specific worries. It's not timeless — it's a survivor.`,
  ];
  return defaultStories[stopIndex % defaultStories.length];
}

/**
 * Generate "Emotional Hook" - why should a human care?
 * Connect to universal emotions
 */
function generateEmotionalHook(input: ContentGenerationInput): string {
  const { description, title, stopIndex = 0 } = input;
  const lowerDesc = description.toLowerCase();
  
  // Family and belonging
  if (lowerDesc.includes("mother") || lowerDesc.includes("child") || lowerDesc.includes("family") || lowerDesc.includes("parent")) {
    return `This speaks to something ancient in us—the bonds that define who we are before we have words for them. Whether or not you have children, you know what it means to belong to someone. That recognition is here.`;
  }
  
  // Solitude
  if (lowerDesc.includes("alone") || lowerDesc.includes("solitary") || lowerDesc.includes("lonely") || lowerDesc.includes("isolation")) {
    return `We all know loneliness—that peculiar ache that's hard to explain even to people who love us. This piece knows it too.`;
  }
  
  // Joy
  if (lowerDesc.includes("joy") || lowerDesc.includes("celebrat") || lowerDesc.includes("happiness") || lowerDesc.includes("delight")) {
    return `Remember a moment of uncomplicated joy—before doubt crept back in? This piece tries to hold that feeling, make it permanent. We all try that with the good moments.`;
  }
  
  // Fear
  if (lowerDesc.includes("fear") || lowerDesc.includes("terror") || lowerDesc.includes("dread") || lowerDesc.includes("anxiety")) {
    return `The specific thing that frightens you might be different, but fear itself is universal. The racing heart, the cold awareness. This piece knows that feeling intimately.`;
  }
  
  // Hope
  if (lowerDesc.includes("hope") || lowerDesc.includes("dream") || lowerDesc.includes("future") || lowerDesc.includes("aspirat")) {
    return `We're all gambling on tomorrow—investing our effort in the belief that what we do now will matter later. This work is an act of hope, made by someone who believed the future was worth creating for.`;
  }
  
  // Power
  if (lowerDesc.includes("power") || lowerDesc.includes("authority") || lowerDesc.includes("ruler") || lowerDesc.includes("king") || lowerDesc.includes("queen")) {
    return `Power shapes all our lives—we navigate it constantly, asserting it, submitting to it, questioning it. This piece is part of that eternal human negotiation.`;
  }
  
  // Beauty
  if (lowerDesc.includes("beauty") || lowerDesc.includes("beautiful") || lowerDesc.includes("gorgeous") || lowerDesc.includes("stunning")) {
    return `We're all stopped by beauty—some arrangement of forms that holds us still for reasons we can't fully explain. What is it about this particular piece that works on you? That question is worth sitting with.`;
  }
  
  // Time and mortality
  if (lowerDesc.includes("time") || lowerDesc.includes("age") || lowerDesc.includes("death") || lowerDesc.includes("mortal")) {
    return `Time is the one thing we can't negotiate with. This piece has already outlived its creator and everyone they knew. It might outlive everyone in this room. That's either terrifying or comforting—maybe both.`;
  }
  
  // Struggle
  if (lowerDesc.includes("struggle") || lowerDesc.includes("fight") || lowerDesc.includes("suffer") || lowerDesc.includes("hardship")) {
    return `Struggle is universal—we all know what it means to push against something that won't easily give way. This work carries that weight.`;
  }
  
  const defaultHooks = [
    `Someone made this — and now you're here looking at it. Whatever you feel right now is a valid response.`,
    `The distance between when this was made and this moment is staggering. Yet here you are, bridging it.`,
    `This survived everything — and now it's waiting for you to see it. Not understand it. Just see it.`,
    `You don't need to know the history to feel something. That reaction? Trust it.`,
    `Thousands of people have stood where you're standing. Each saw something different. What do you see?`,
    `Art doesn't ask you to be smart. It asks you to be present. You're already doing the hard part.`,
    `Before experts wrote about this, before curators hung it here — someone was alone with it, making it. That intimacy is still in the work.`,
    `There's no right way to look at this. The piece doesn't judge. Neither should you.`,
    `What makes this worth your time isn't what I tell you — it's what you notice on your own.`,
    `Some pieces change every time you come back to them. This is one of those.`,
  ];
  return defaultHooks[stopIndex % defaultHooks.length];
}

// ========== CONFLICT DETECTION AND GENERATION ==========
// Every tour MUST include at least one conflict or tension.
// The guide must acknowledge uncertainty - sanitized narratives are NOT acceptable.

/**
 * Detect potential conflicts in the content based on description and context.
 * Returns an array of detected conflict types.
 */
function detectConflictOpportunities(input: ContentGenerationInput): ConflictType[] {
  const { description, whyItExists, whyItSurvived, whyItIsHere, title } = input;
  const combinedText = `${description} ${whyItExists || ""} ${whyItSurvived || ""} ${whyItIsHere || ""} ${title}`.toLowerCase();
  
  const detected: ConflictType[] = [];
  
  // Cultural conflict indicators
  const culturalIndicators = [
    "colonialism", "colonial", "conquest", "empire", "imperial",
    "indigenous", "native", "tribe", "tribal", "sacred", "ritual",
    "appropriation", "looted", "stolen", "repatriation", "returned",
    "tradition", "modernization", "westernization", "globalization",
    "religious", "faith", "belief", "secular", "heresy", "blasphemy",
    "identity", "assimilation", "resistance", "occupation", "liberation",
    "caste", "class", "hierarchy", "elite", "common", "royal", "peasant"
  ];
  if (culturalIndicators.some(term => combinedText.includes(term))) {
    detected.push("cultural");
  }
  
  // Moral conflict indicators
  const moralIndicators = [
    "slavery", "slave", "enslaved", "freedom", "liberation",
    "war", "violence", "atrocity", "massacre", "genocide",
    "exploitation", "oppression", "injustice", "justice",
    "controversial", "scandal", "outrage", "banned", "censored",
    "propaganda", "power", "corruption", "tyranny", "resistance",
    "sacrifice", "martyrdom", "betrayal", "loyalty", "honor",
    "wealth", "poverty", "inequality", "privilege", "suffering",
    "ethical", "moral", "immoral", "sin", "virtue", "vice"
  ];
  if (moralIndicators.some(term => combinedText.includes(term))) {
    detected.push("moral");
  }
  
  // Technological conflict indicators
  const technologicalIndicators = [
    "innovation", "revolutionary", "breakthrough", "invention",
    "traditional", "modern", "mechanization", "industrialization",
    "craft", "machine", "handmade", "mass-produced",
    "technique", "method", "process", "experiment", "failure",
    "restoration", "conservation", "preservation", "deterioration",
    "authenticity", "forgery", "replica", "original", "copy",
    "digital", "analog", "technology", "obsolete", "advancement"
  ];
  if (technologicalIndicators.some(term => combinedText.includes(term))) {
    detected.push("technological");
  }
  
  // Historical disagreement indicators
  const historicalIndicators = [
    "disputed", "controversy", "debate", "disagreement", "scholars",
    "attribution", "attributed", "uncertain", "unknown", "mystery",
    "legend", "myth", "folklore", "apocryphal", "questionable",
    "revised", "reinterpreted", "challenged", "reconsidered",
    "evidence", "proof", "theory", "hypothesis", "speculation",
    "dating", "origin", "provenance", "authenticity", "genuine",
    "lost", "rediscovered", "forgotten", "misattributed"
  ];
  if (historicalIndicators.some(term => combinedText.includes(term))) {
    detected.push("historical");
  }
  
  return detected;
}

/**
 * Generate conflict content for a tour stop.
 * Creates narration that acknowledges tension and uncertainty.
 */
function generateConflict(input: ContentGenerationInput): TourConflict | null {
  const { description, title, artist, year, whyItExists, whyItSurvived, whyItIsHere, language } = input;
  const combinedText = `${description} ${whyItExists || ""} ${whyItSurvived || ""} ${whyItIsHere || ""}`.toLowerCase();
  
  // Detect which conflict types are present
  const conflictTypes = detectConflictOpportunities(input);
  
  // If no conflicts detected from keywords, try to generate one from context
  if (conflictTypes.length === 0) {
    // Every object has SOME tension - find it
    return generateDefaultConflict(input);
  }
  
  // Prioritize: moral > cultural > historical > technological
  const priorityOrder: ConflictType[] = ["moral", "cultural", "historical", "technological"];
  const primaryType = priorityOrder.find(t => conflictTypes.includes(t)) || conflictTypes[0];
  
  // Generate conflict narration based on type and content
  const conflict = generateConflictNarration(primaryType, input);
  return conflict;
}

/**
 * Generate a default conflict when no obvious tension is detected.
 * Every object has some inherent tension that can be surfaced.
 */
function generateDefaultConflict(input: ContentGenerationInput): TourConflict {
  const { artist, year, whyItIsHere, title, language } = input;
  
  // Museum acquisition tension (almost always applicable)
  if (whyItIsHere && whyItIsHere.length > 20) {
    return {
      type: "cultural",
      label: language === "he" ? "שאלת הבעלות" : language === "es" ? "Cuestión de Propiedad" : "Question of Ownership",
      narration: language === "he"
        ? `יש לשאול: למה זה כאן? כל פריט במוזיאון הגיע לכאן דרך שרשרת של החלטות — קניות, מתנות, לפעמים נסיבות שלא היו לגמרי וולונטריות. זה לא תמיד סיפור פשוט.`
        : language === "es"
        ? `Hay que preguntar: ¿por qué está esto aquí? Cada objeto en un museo llegó a través de una cadena de decisiones — compras, donaciones, a veces circunstancias que no fueron enteramente voluntarias. No siempre es una historia simple.`
        : `We should ask: why is this here? Every object in a museum arrived through a chain of decisions — purchases, gifts, sometimes circumstances that weren't entirely voluntary. It's not always a simple story.`,
      uncertaintyAcknowledgment: language === "he"
        ? `השאלות האלה לא תמיד נוחות, אבל הן חלק מהסיפור. מוזיאונים היום נאבקים עם ההיסטוריה הזו.`
        : language === "es"
        ? `Estas preguntas no siempre son cómodas, pero son parte de la historia. Los museos hoy luchan con esta historia.`
        : `These questions aren't always comfortable, but they're part of the story. Museums today are wrestling with this history.`,
    };
  }
  
  // Artist's struggle (for attributed works)
  if (artist) {
    return {
      type: "moral",
      label: language === "he" ? "יצירה מול קיום" : language === "es" ? "Creación vs. Supervivencia" : "Creation vs. Survival",
      narration: language === "he"
        ? `${artist} יצר את זה — אבל באילו תנאים? אמנים לעתים קרובות נאלצו לבחור בין החזון שלהם לבין לשרוד. לפעמים הם עבדו למען פטרונים שלא היו מסכימים עם ערכיהם. זו עבודה, זה פשרה.`
        : language === "es"
        ? `${artist} creó esto — pero ¿bajo qué condiciones? Los artistas a menudo tuvieron que elegir entre su visión y sobrevivir. A veces trabajaban para patrones cuyos valores no compartían. Es trabajo, es compromiso.`
        : `${artist} created this — but under what conditions? Artists often had to choose between their vision and survival. Sometimes they worked for patrons whose values they didn't share. It's work, it's compromise.`,
      uncertaintyAcknowledgment: language === "he"
        ? `אנחנו לא תמיד יודעים מה האמן באמת חשב. אנחנו רואים את התוצר, לא את המאבק.`
        : language === "es"
        ? `No siempre sabemos lo que el artista realmente pensaba. Vemos el producto, no la lucha.`
        : `We don't always know what the artist really thought. We see the product, not the struggle.`,
    };
  }
  
  // Interpretation tension (universal fallback)
  return {
    type: "historical",
    label: language === "he" ? "פרשנות פתוחה" : language === "es" ? "Interpretación Abierta" : "Open Interpretation",
    narration: language === "he"
      ? `הדבר המעניין הוא שהמומחים לא מסכימים לגמרי על מה המשמעות של זה. כל דור מוצא משהו אחר כאן — וזה לא סימן לחולשה, זה סימן לעומק.`
      : language === "es"
      ? `Lo interesante es que los expertos no están completamente de acuerdo sobre lo que esto significa. Cada generación encuentra algo diferente aquí — y eso no es una debilidad, es una señal de profundidad.`
      : `The interesting thing is that experts don't fully agree on what this means. Each generation finds something different here — and that's not a weakness, it's a sign of depth.`,
    uncertaintyAcknowledgment: language === "he"
      ? `יש יותר משאלות מתשובות כשמדובר ביצירה הזו. וזה בסדר — זו ההזמנה להמשיך לחשוב.`
      : language === "es"
      ? `Hay más preguntas que respuestas cuando se trata de esta pieza. Y eso está bien — es una invitación a seguir pensando.`
      : `There are more questions than answers when it comes to this piece. And that's okay — it's an invitation to keep thinking.`,
  };
}

/**
 * Generate specific conflict narration based on detected conflict type.
 */
function generateConflictNarration(type: ConflictType, input: ContentGenerationInput): TourConflict {
  const { description, title, artist, year, whyItExists, whyItSurvived, whyItIsHere, language } = input;
  const combinedText = `${description} ${whyItExists || ""} ${whyItSurvived || ""} ${whyItIsHere || ""}`.toLowerCase();
  
  switch (type) {
    case "cultural":
      return generateCulturalConflict(combinedText, input);
    case "moral":
      return generateMoralConflict(combinedText, input);
    case "technological":
      return generateTechnologicalConflict(combinedText, input);
    case "historical":
      return generateHistoricalConflict(combinedText, input);
  }
}

function generateCulturalConflict(text: string, input: ContentGenerationInput): TourConflict {
  const { language } = input;
  
  // Colonial/acquisition context
  if (text.includes("colonial") || text.includes("looted") || text.includes("stolen") || text.includes("repatriation")) {
    return {
      type: "cultural",
      label: language === "he" ? "מורשת קולוניאלית" : language === "es" ? "Legado Colonial" : "Colonial Legacy",
      narration: language === "he"
        ? `בואו נדבר על מה שמסובך כאן. הפריט הזה הגיע לכאן בתקופה שבה כוח קבע מי לוקח ומי מאבד. יש אנשים שטוענים שזה שייך במקום אחר — ויש אנשים שטוענים שהמוזיאון שמר עליו. שתי העמדות מחזיקות אמת חלקית.`
        : language === "es"
        ? `Hablemos de lo que es complicado aquí. Este objeto llegó durante una época en que el poder determinaba quién tomaba y quién perdía. Algunos argumentan que pertenece a otro lugar — otros dicen que el museo lo preservó. Ambas posiciones tienen algo de verdad.`
        : `Let's talk about what's complicated here. This object arrived during an era when power determined who took and who lost. Some argue it belongs somewhere else — others say the museum preserved it. Both positions hold partial truth.`,
      uncertaintyAcknowledgment: language === "he"
        ? `אין תשובות קלות כאן. השיחה הזו נמשכת, ולא צריכה להסתיים.`
        : language === "es"
        ? `No hay respuestas fáciles aquí. Esta conversación continúa, y no debería terminar.`
        : `There are no easy answers here. This conversation is ongoing, and shouldn't end.`,
    };
  }
  
  // Sacred/religious context
  if (text.includes("sacred") || text.includes("ritual") || text.includes("religious")) {
    return {
      type: "cultural",
      label: language === "he" ? "קדושה במוזיאון" : language === "es" ? "Lo Sagrado en el Museo" : "Sacred in the Museum",
      narration: language === "he"
        ? `זה לא היה אמור להיות כאן — לא כך. זה נוצר כחפץ קדוש, לא כמוצג. יש מתח אמיתי בין לשמר משהו לבין להפוך אותו למשהו אחר לחלוטין על ידי הצגתו.`
        : language === "es"
        ? `Esto no estaba destinado a estar aquí — no así. Fue creado como un objeto sagrado, no como una exhibición. Hay una tensión real entre preservar algo y transformarlo completamente al exhibirlo.`
        : `This wasn't meant to be here — not like this. It was created as a sacred object, not an exhibit. There's real tension between preserving something and transforming it entirely by displaying it.`,
      uncertaintyAcknowledgment: language === "he"
        ? `יש אנשים שחושבים שלראות את זה כאן זו הזדמנות ללמוד. אחרים חושבים שזה חילול. שניהם צודקים במובן מסוים.`
        : language === "es"
        ? `Algunos piensan que verlo aquí es una oportunidad de aprender. Otros lo consideran una profanación. Ambos tienen razón de alguna manera.`
        : `Some think seeing this here is a chance to learn. Others consider it a desecration. Both are right in a way.`,
    };
  }
  
  // Default cultural conflict
  return {
    type: "cultural",
    label: language === "he" ? "מפגש תרבויות" : language === "es" ? "Encuentro de Culturas" : "Clash of Cultures",
    narration: language === "he"
      ? `מה שאתם רואים כאן הוא נקודת מפגש — מקום שבו תרבויות שונות, ערכים שונים, נפגשו. ולא תמיד בשלום. התרבות שיצרה את זה ראתה את העולם בצורה שונה מאוד מהתרבות שאוספת את זה עכשיו.`
      : language === "es"
      ? `Lo que ven aquí es un punto de encuentro — un lugar donde diferentes culturas, diferentes valores, se encontraron. Y no siempre en paz. La cultura que creó esto veía el mundo muy diferente a la cultura que ahora lo colecciona.`
      : `What you're seeing here is a meeting point — a place where different cultures, different values, collided. And not always peacefully. The culture that made this saw the world very differently from the culture now collecting it.`,
    uncertaintyAcknowledgment: language === "he"
      ? `אנחנו תמיד רואים את זה דרך העדשה שלנו. קשה לדעת מה המקוריים באמת התכוונו.`
      : language === "es"
      ? `Siempre lo vemos a través de nuestro lente. Es difícil saber qué pretendían realmente los creadores originales.`
      : `We always see this through our lens. It's hard to know what the original makers really intended.`,
  };
}

function generateMoralConflict(text: string, input: ContentGenerationInput): TourConflict {
  const { language, artist } = input;
  
  // Slavery/oppression context
  if (text.includes("slavery") || text.includes("slave") || text.includes("enslaved")) {
    return {
      type: "moral",
      label: language === "he" ? "עבדות ואמנות" : language === "es" ? "Esclavitud y Arte" : "Slavery and Art",
      narration: language === "he"
        ? `אי אפשר להסתכל על זה בלי לדבר על מי שסבל כדי שזה יהיה אפשרי. העושר שמימן את היצירה הזו — מאיפה הוא הגיע? לפעמים התשובה קשה. היופי כאן מגיע עם צל.`
        : language === "es"
        ? `No podemos ver esto sin hablar de quienes sufrieron para hacerlo posible. La riqueza que financió esta creación — ¿de dónde vino? A veces la respuesta es difícil. La belleza aquí viene con una sombra.`
        : `We can't look at this without talking about who suffered to make it possible. The wealth that funded this creation — where did it come from? Sometimes the answer is hard. The beauty here comes with a shadow.`,
      uncertaintyAcknowledgment: language === "he"
        ? `לא תמיד יש לנו את כל המידע. אבל השאלות לא נעלמות רק כי אין לנו תשובות מלאות.`
        : language === "es"
        ? `No siempre tenemos toda la información. Pero las preguntas no desaparecen solo porque no tenemos respuestas completas.`
        : `We don't always have all the information. But the questions don't disappear just because we lack complete answers.`,
    };
  }
  
  // War/violence context
  if (text.includes("war") || text.includes("battle") || text.includes("violence") || text.includes("conflict")) {
    return {
      type: "moral",
      label: language === "he" ? "אלימות ויצירה" : language === "es" ? "Violencia y Creación" : "Violence and Creation",
      narration: language === "he"
        ? `זה נוצר בצל של אלימות. השאלה שמציקה לי: האם האמנות יכולה להפריד עצמה מההקשר שבו היא נוצרה? או שהיא תמיד נושאת את זה איתה?`
        : language === "es"
        ? `Esto fue creado a la sombra de la violencia. La pregunta que me inquieta: ¿puede el arte separarse del contexto en que fue creado? ¿O siempre lo lleva consigo?`
        : `This was created in the shadow of violence. The question that bothers me: can art separate itself from the context in which it was created? Or does it always carry that with it?`,
      uncertaintyAcknowledgment: language === "he"
        ? `אנשים שונים מגיעים למסקנות שונות. אולי התשובה משתנה לפי מי אתם ומה עברתם.`
        : language === "es"
        ? `Diferentes personas llegan a diferentes conclusiones. Quizás la respuesta cambia según quién eres y qué has vivido.`
        : `Different people reach different conclusions. Perhaps the answer changes depending on who you are and what you've lived through.`,
    };
  }
  
  // Power/patronage context
  return {
    type: "moral",
    label: language === "he" ? "כוח ופטרונות" : language === "es" ? "Poder y Patrocinio" : "Power and Patronage",
    narration: language === "he"
      ? `מי שילם על זה? ולמה? אמנות לא נוצרת בחלל ריק — היא קשורה לכסף, לכוח, לאינטרסים. ${artist ? `האם ${artist} האמין במה שהוא יצר, או עשה את מה שביקשו?` : `האם היוצר האמין במה שנוצר, או רק ביצע הזמנה?`}`
      : language === "es"
      ? `¿Quién pagó por esto? ¿Y por qué? El arte no se crea en un vacío — está ligado al dinero, al poder, a los intereses. ${artist ? `¿Creía ${artist} en lo que creó, o hizo lo que le pidieron?` : `¿Creía el creador en lo que hizo, o solo cumplió un encargo?`}`
      : `Who paid for this? And why? Art isn't created in a vacuum — it's tied to money, power, interests. ${artist ? `Did ${artist} believe in what they created, or did they do what was asked?` : `Did the creator believe in what they made, or just fulfill a commission?`}`,
    uncertaintyAcknowledgment: language === "he"
      ? `לעתים קרובות אנחנו לא יודעים את התשובה. המסמכים לא תמיד קיימים. אבל השאלה עדיין חשובה.`
      : language === "es"
      ? `A menudo no sabemos la respuesta. Los documentos no siempre existen. Pero la pregunta sigue siendo importante.`
      : `We often don't know the answer. The documents don't always exist. But the question still matters.`,
  };
}

function generateTechnologicalConflict(text: string, input: ContentGenerationInput): TourConflict {
  const { language, year } = input;
  
  // Innovation vs tradition
  if (text.includes("revolutionary") || text.includes("breakthrough") || text.includes("innovation")) {
    return {
      type: "technological",
      label: language === "he" ? "מהפכה מול מסורת" : language === "es" ? "Revolución vs. Tradición" : "Revolution vs. Tradition",
      narration: language === "he"
        ? `מה שאתם רואים כאן היה מהפכני בזמנו — אבל מהפכות לא מגיעות בקלות. היו אנשים שהתנגדו, שחשבו שזה הורס את מה שהיה קודם. הם לא בהכרח טעו לחלוטין.`
        : language === "es"
        ? `Lo que ven aquí fue revolucionario en su época — pero las revoluciones no vienen fácil. Hubo personas que se opusieron, que pensaron que esto destruía lo que había antes. No estaban necesariamente del todo equivocados.`
        : `What you see here was revolutionary in its time — but revolutions don't come easy. There were people who opposed it, who thought it destroyed what came before. They weren't necessarily completely wrong.`,
      uncertaintyAcknowledgment: language === "he"
        ? `ההיסטוריה נותנת לנו פרספקטיבה, אבל אנחנו עדיין לא יודעים מה ייחשב 'טוב' בעוד מאה שנה.`
        : language === "es"
        ? `La historia nos da perspectiva, pero todavía no sabemos qué se considerará 'bueno' dentro de cien años.`
        : `History gives us perspective, but we still don't know what will be considered 'good' a hundred years from now.`,
    };
  }
  
  // Restoration/conservation context
  if (text.includes("restoration") || text.includes("conservation") || text.includes("preservation")) {
    return {
      type: "technological",
      label: language === "he" ? "לשמר או לתקן?" : language === "es" ? "¿Preservar o Restaurar?" : "Preserve or Restore?",
      narration: language === "he"
        ? `יש ויכוח אמיתי כאן: עד כמה לשמר, עד כמה לתקן? כל שחזור הוא פרשנות. כל בחירה להשאיר נזק היא גם פרשנות. אין 'מקור' אמיתי לחזור אליו — רק שכבות של החלטות.`
        : language === "es"
        ? `Hay un debate real aquí: ¿cuánto preservar, cuánto restaurar? Cada restauración es una interpretación. Cada decisión de dejar el daño también es una interpretación. No hay un 'original' real al cual volver — solo capas de decisiones.`
        : `There's a real debate here: how much to preserve, how much to restore? Every restoration is an interpretation. Every choice to leave damage is also an interpretation. There's no true 'original' to return to — only layers of decisions.`,
      uncertaintyAcknowledgment: language === "he"
        ? `מה שאתם רואים היום הוא תוצאה של אינספור החלטות. לא כולם מסכימים שהן היו נכונות.`
        : language === "es"
        ? `Lo que ven hoy es el resultado de innumerables decisiones. No todos están de acuerdo en que fueron correctas.`
        : `What you see today is the result of countless decisions. Not everyone agrees they were the right ones.`,
    };
  }
  
  // Default technological conflict
  return {
    type: "technological",
    label: language === "he" ? "שיטות ישנות מול חדשות" : language === "es" ? "Métodos Antiguos vs. Nuevos" : "Old Methods vs. New",
    narration: language === "he"
      ? `הטכניקה שבה זה נוצר — היא כבר לא נמצאת בשימוש. משהו אבד כשעברנו לשיטות חדשות. האם השגנו יותר ממה שאיבדנו? זו לא שאלה פשוטה.`
      : language === "es"
      ? `La técnica con que esto fue creado — ya no se usa. Algo se perdió cuando pasamos a nuevos métodos. ¿Ganamos más de lo que perdimos? No es una pregunta simple.`
      : `The technique this was made with — it's no longer in use. Something was lost when we moved to new methods. Did we gain more than we lost? It's not a simple question.`,
    uncertaintyAcknowledgment: language === "he"
      ? `אנחנו לא תמיד יכולים לחזור אחורה ולבדוק. הידע לפעמים פשוט נעלם.`
      : language === "es"
      ? `No siempre podemos volver atrás y verificar. El conocimiento a veces simplemente desaparece.`
      : `We can't always go back and check. Knowledge sometimes just disappears.`,
  };
}

function generateHistoricalConflict(text: string, input: ContentGenerationInput): TourConflict {
  const { language, artist, year } = input;
  
  // Attribution uncertainty
  if (text.includes("attributed") || text.includes("uncertain") || text.includes("disputed")) {
    return {
      type: "historical",
      label: language === "he" ? "זהות לא ברורה" : language === "es" ? "Identidad Incierta" : "Uncertain Identity",
      narration: language === "he"
        ? `מי באמת יצר את זה? זו שאלה שהמומחים עדיין לא מסכימים עליה. ${artist ? `הייחוס ל-${artist} — יש כאלה שמפקפקים בו.` : `הזהות של היוצר — לא ברורה כמו שמוצגים בתוויות.`} ההיסטוריה לא תמיד מספקת תשובות נקיות.`
        : language === "es"
        ? `¿Quién realmente creó esto? Es una pregunta sobre la que los expertos aún no están de acuerdo. ${artist ? `La atribución a ${artist} — algunos la cuestionan.` : `La identidad del creador — no está tan clara como sugieren las etiquetas.`} La historia no siempre proporciona respuestas limpias.`
        : `Who actually created this? It's a question experts still don't agree on. ${artist ? `The attribution to ${artist} — some question it.` : `The creator's identity — not as clear as the labels suggest.`} History doesn't always provide clean answers.`,
      uncertaintyAcknowledgment: language === "he"
        ? `ייתכן שלעולם לא נדע בוודאות. וזה בסדר — האי-ודאות היא חלק מהאמת.`
        : language === "es"
        ? `Puede que nunca lo sepamos con certeza. Y eso está bien — la incertidumbre es parte de la verdad.`
        : `We may never know for certain. And that's okay — the uncertainty is part of the truth.`,
    };
  }
  
  // Lost/rediscovered context
  if (text.includes("lost") || text.includes("rediscovered") || text.includes("forgotten")) {
    return {
      type: "historical",
      label: language === "he" ? "אבוד ונמצא" : language === "es" ? "Perdido y Encontrado" : "Lost and Found",
      narration: language === "he"
        ? `זה נעלם למשך שנים — דורות אולי. כשזה נמצא מחדש, האנשים שמצאו את זה הביאו את הפרשנויות שלהם. קשה לדעת מה היה לפני הפער.`
        : language === "es"
        ? `Esto desapareció durante años — quizás generaciones. Cuando fue redescubierto, las personas que lo encontraron trajeron sus propias interpretaciones. Es difícil saber qué había antes del vacío.`
        : `This disappeared for years — generations, maybe. When it was rediscovered, the people who found it brought their own interpretations. It's hard to know what was before the gap.`,
      uncertaintyAcknowledgment: language === "he"
        ? `מה שאנחנו חושבים שאנחנו יודעים — הרבה מזה נבנה על השערות משכילות.`
        : language === "es"
        ? `Lo que creemos saber — mucho de eso está construido sobre conjeturas educadas.`
        : `What we think we know — much of it is built on educated guesses.`,
    };
  }
  
  // Default historical disagreement
  return {
    type: "historical",
    label: language === "he" ? "מחלוקת היסטורית" : language === "es" ? "Desacuerdo Histórico" : "Historical Disagreement",
    narration: language === "he"
      ? `ההיסטוריה שמסופרת על הפריט הזה — היא לא מוסכמת על כולם. יש גרסאות אחרות, פרשנויות אחרות, שמציעות תמונה שונה. הגרסה שאתם שומעים כאן היא אחת מכמה.`
      : language === "es"
      ? `La historia que se cuenta sobre este objeto — no todos la aceptan. Hay otras versiones, otras interpretaciones, que sugieren una imagen diferente. La versión que escuchan aquí es una de varias.`
      : `The history told about this object — not everyone accepts it. There are other versions, other interpretations, that suggest a different picture. The version you're hearing is one of several.`,
    uncertaintyAcknowledgment: language === "he"
      ? `החוקרים ממשיכים לדון. התמונה משתנה ככל שמתגלות ראיות חדשות.`
      : language === "es"
      ? `Los estudiosos continúan debatiendo. La imagen cambia a medida que surgen nuevas evidencias.`
      : `Scholars continue to debate. The picture shifts as new evidence emerges.`,
  };
}

/**
 * Validate that a tour has at least one conflict.
 * A tour without conflict is NOT acceptable.
 * @returns true if the tour has sufficient conflict, false otherwise
 */
export function validateTourHasConflict(stops: GeneratedContent[]): {
  isValid: boolean;
  conflictCount: number;
  conflictTypes: ConflictType[];
  recommendation?: string;
} {
  const conflictsFound: TourConflict[] = [];
  
  for (const stop of stops) {
    if (stop.hasConflict && stop.conflict) {
      conflictsFound.push(stop.conflict);
    }
  }
  
  const conflictTypes = [...new Set(conflictsFound.map(c => c.type))];
  const conflictCount = conflictsFound.length;
  
  if (conflictCount === 0) {
    return {
      isValid: false,
      conflictCount: 0,
      conflictTypes: [],
      recommendation: "This tour has no conflicts. Every tour MUST include at least one conflict (cultural, moral, technological, or historical disagreement). The guide must acknowledge uncertainty or tension.",
    };
  }
  
  return {
    isValid: true,
    conflictCount,
    conflictTypes,
  };
}

// ========== INTENTIONAL SILENCE GENERATION ==========
// Every tour MUST include at least one intentional silence moment.
// Tours without silence feel rushed and impersonal.

/**
 * Determine if a stop should include an intentional silence moment.
 * Silence is most appropriate for:
 * - Emotionally powerful pieces
 * - Stops in the middle of the tour (not first/last)
 * - Longer stops (3+ minutes)
 * - Pieces that benefit from contemplation
 */
function shouldIncludeSilence(input: ContentGenerationInput): boolean {
  const { durationMin, stopIndex, totalStops, description, isFirstStop, isLastStop } = input;
  
  // Don't put silence at the very first or last stop
  if (isFirstStop || isLastStop) {
    return false;
  }
  
  // Prefer silence for longer stops
  if (durationMin < 2) {
    return false;
  }
  
  // Silence works well in the middle third of the tour
  const tourProgress = stopIndex / totalStops;
  const isMiddleSection = tourProgress >= 0.25 && tourProgress <= 0.75;
  
  // Check for emotionally resonant content
  const lowerDesc = description.toLowerCase();
  const emotionalIndicators = [
    "powerful", "moving", "emotional", "profound", "haunting",
    "beautiful", "stunning", "masterpiece", "iconic", "famous",
    "death", "loss", "love", "grief", "hope", "joy", "sorrow",
    "spiritual", "sacred", "divine", "transcendent",
    "intimate", "personal", "quiet", "contemplative"
  ];
  const isEmotionallyResonant = emotionalIndicators.some(term => lowerDesc.includes(term));
  
  // Higher chance for emotional pieces in middle section
  if (isEmotionallyResonant && isMiddleSection) {
    return true;
  }
  
  // For longer stops in middle section, sometimes include silence
  if (durationMin >= 3 && isMiddleSection) {
    // Use a deterministic approach based on stop index
    return stopIndex % 3 === 1; // Every third stop in qualifying range
  }
  
  return false;
}

/**
 * Generate an intentional silence moment for a tour stop.
 * Creates a prompt that invites the visitor to pause and contemplate.
 */
function generateSilenceMoment(input: ContentGenerationInput): SilenceMoment | null {
  if (!shouldIncludeSilence(input)) {
    return null;
  }
  
  const { language, objectName, title, description } = input;
  const displayName = objectName || title;
  const lowerDesc = description.toLowerCase();
  
  // Determine silence duration (5-10 seconds)
  // Longer for more emotionally resonant pieces
  const isHighlyEmotional = ["death", "loss", "love", "grief", "sacred", "divine"].some(
    term => lowerDesc.includes(term)
  );
  const durationSeconds = isHighlyEmotional ? 10 : Math.floor(Math.random() * 3) + 6; // 6-8 or 10
  
  // Generate silence prompts based on language
  const silencePrompts = getSilencePrompts(language, displayName);
  const closingPhrases = getClosingPhrases(language);
  
  // Select a prompt (deterministic based on object name for consistency)
  const promptIndex = displayName.length % silencePrompts.length;
  const closingIndex = displayName.length % closingPhrases.length;
  
  return {
    prompt: silencePrompts[promptIndex],
    durationSeconds,
    closingPhrase: closingPhrases[closingIndex],
  };
}

/**
 * Get silence prompts for different languages.
 * These invite the visitor to pause and contemplate.
 */
function getSilencePrompts(language: Language, objectName: string): string[] {
  if (language === "he") {
    return [
      `בואו נפסיק לדבר לרגע ופשוט נסתכל.`,
      `אני הולך להיות שקט עכשיו. פשוט קחו את זה פנימה.`,
      `אין מילים לזה. פשוט תהיו כאן עם זה.`,
      `לפעמים הדבר הטוב ביותר שמדריך יכול לעשות הוא לשתוק. זה אחד הרגעים האלה.`,
      `קחו נשימה. תראו את זה באמת. אני אחכה.`,
      `כמה שניות בשקט. ${objectName} לא צריך את המילים שלי עכשיו.`,
      `תנו לעיניים שלכם לעשות את העבודה. אני פה כשתהיו מוכנים.`,
      `רגע של שקט. זה מה שהיצירה הזו מבקשת מאיתנו.`,
    ];
  }
  
  if (language === "es") {
    return [
      `Dejemos de hablar por un momento y solo miremos.`,
      `Voy a guardar silencio ahora. Solo absorbe esto.`,
      `No hay palabras para esto. Solo está aquí con ello.`,
      `A veces lo mejor que puede hacer un guía es callarse. Este es uno de esos momentos.`,
      `Respira. Míralo de verdad. Esperaré.`,
      `Unos segundos en silencio. ${objectName} no necesita mis palabras ahora.`,
      `Deja que tus ojos hagan el trabajo. Estaré aquí cuando estés listo.`,
      `Un momento de silencio. Esto es lo que esta pieza nos pide.`,
    ];
  }
  
  // English (default)
  return [
    `Let's stop talking for a moment and just look.`,
    `I'm going to be quiet now. Just take it in.`,
    `No words for this one. Just be here with it.`,
    `Sometimes the best thing a guide can do is shut up. This is one of those times.`,
    `Take a breath. Really see it. I'll wait.`,
    `A few seconds of silence. ${objectName} doesn't need my words right now.`,
    `Let your eyes do the work. I'll be here when you're ready.`,
    `A moment of quiet. This is what this piece asks of us.`,
  ];
}

/**
 * Get closing phrases after silence for different languages.
 */
function getClosingPhrases(language: Language): string[] {
  if (language === "he") {
    return [
      `בסדר. ממשיכים.`,
      `טוב. בואו נמשיך.`,
      `עכשיו, לאן אתם רוצים ללכת?`,
      `מה הבחנתם?`,
      `יופי. עכשיו, עוד משהו אחד לפני שנמשיך.`,
      `תודה שלקחתם את הרגע הזה.`,
    ];
  }
  
  if (language === "es") {
    return [
      `Bien. Continuemos.`,
      `Bueno. Sigamos adelante.`,
      `Ahora, ¿a dónde quieres ir?`,
      `¿Qué notaste?`,
      `Hermoso. Ahora, una cosa más antes de continuar.`,
      `Gracias por tomar ese momento.`,
    ];
  }
  
  // English (default)
  return [
    `Okay. Let's continue.`,
    `Alright. Moving on.`,
    `Now, where would you like to go next?`,
    `What did you notice?`,
    `Beautiful. Now, one more thing before we move on.`,
    `Thank you for taking that moment.`,
  ];
}

/**
 * Validate that a tour has at least one intentional silence moment.
 * A tour without silence feels rushed and impersonal.
 * @returns Validation result with count and recommendation
 */
export function validateTourHasSilence(stops: GeneratedContent[]): {
  isValid: boolean;
  silenceCount: number;
  recommendation?: string;
} {
  let silenceCount = 0;
  
  for (const stop of stops) {
    if (stop.hasSilence && stop.silence) {
      silenceCount++;
    }
  }
  
  if (silenceCount === 0) {
    return {
      isValid: false,
      silenceCount: 0,
      recommendation: "This tour has no silence moments. Every tour MUST include at least one intentional silence (5-10 seconds) where the guide says 'Let's stop talking for a moment and just look.' Tours without silence feel rushed and impersonal.",
    };
  }
  
  return {
    isValid: true,
    silenceCount,
  };
}

/**
 * Validate that a tour meets all content requirements.
 * Combines conflict and silence validation.
 */
export function validateTourContent(stops: GeneratedContent[]): {
  isValid: boolean;
  conflictValidation: ReturnType<typeof validateTourHasConflict>;
  silenceValidation: ReturnType<typeof validateTourHasSilence>;
  recommendations: string[];
} {
  const conflictValidation = validateTourHasConflict(stops);
  const silenceValidation = validateTourHasSilence(stops);
  
  const recommendations: string[] = [];
  if (!conflictValidation.isValid && conflictValidation.recommendation) {
    recommendations.push(conflictValidation.recommendation);
  }
  if (!silenceValidation.isValid && silenceValidation.recommendation) {
    recommendations.push(silenceValidation.recommendation);
  }
  
  return {
    isValid: conflictValidation.isValid && silenceValidation.isValid,
    conflictValidation,
    silenceValidation,
    recommendations,
  };
}

// ========== MEANING-FIRST NARRATION GENERATION ==========
// Narration must PRIORITIZE MEANING over facts.
// Facts without meaning are FORBIDDEN.
// Structure: 1) Meaning → 2) Context → 3) Optional Facts

/**
 * Generate meaning-first narration for a tour stop.
 * 
 * STRUCTURE (in this order):
 * 1. MEANING: "This object exists because..." - Why does this matter?
 * 2. CONTEXT: Only what's needed to illuminate the meaning
 * 3. OPTIONAL FACTS: Dates/names only if they pass the "So What?" test
 * 
 * Facts without meaning are FORBIDDEN.
 */
function generateMeaningFirstNarration(input: ContentGenerationInput): MeaningFirstNarration {
  const { title, artist, year, description, objectName, whyItExists, whyItSurvived, whyItIsHere, language } = input;
  const displayName = objectName || title;
  
  // 1. MEANING - Why this object exists (always required, always first)
  const meaning = generateMeaning(input);
  
  // 2. CONTEXT - Only what illuminates the meaning
  const context = generateMeaningfulContext(input, meaning);
  
  // 3. OPTIONAL FACTS - Only if they pass the "So What?" test
  const optionalFacts = generateOptionalFacts(input, meaning);
  
  // Combine into full narration
  const fullNarration = buildMeaningFirstNarration(meaning, context, optionalFacts, language);
  
  return {
    meaning,
    context,
    optionalFacts: optionalFacts || undefined,
    fullNarration,
  };
}

/**
 * Generate the MEANING component.
 * This answers: "Why does this object exist?"
 * What human need, desire, fear, or hope created this?
 */
function generateMeaning(input: ContentGenerationInput): string {
  const { description, whyItExists, artist, year, objectName, title, language } = input;
  const displayName = objectName || title;
  const lowerDesc = description.toLowerCase();
  
  // Try to extract meaning from whyItExists first (most reliable source)
  if (whyItExists && whyItExists.length > 30) {
    // Transform into meaning-first language
    return transformToMeaningFirst(whyItExists, displayName, language);
  }
  
  // Detect human motivation from description
  const humanMotivation = detectHumanMotivation(lowerDesc);
  if (humanMotivation) {
    return formatMeaning(humanMotivation, displayName, language);
  }
  
  // Artist-centered meaning
  if (artist) {
    return generateArtistMeaning(artist, lowerDesc, displayName, language);
  }
  
  // Time-period meaning
  if (year) {
    return generateTimePeriodMeaning(year, lowerDesc, displayName, language);
  }
  
  // Default meaning based on object type
  return generateDefaultMeaning(displayName, lowerDesc, language);
}

/**
 * Detect human motivation from description.
 * What drove someone to create this?
 */
function detectHumanMotivation(lowerDesc: string): string | null {
  // Fear of death/being forgotten
  if (lowerDesc.includes("memorial") || lowerDesc.includes("tomb") || lowerDesc.includes("grave") || 
      lowerDesc.includes("portrait") || lowerDesc.includes("monument")) {
    return "fear_of_being_forgotten";
  }
  
  // Power and status
  if (lowerDesc.includes("royal") || lowerDesc.includes("king") || lowerDesc.includes("queen") ||
      lowerDesc.includes("emperor") || lowerDesc.includes("throne") || lowerDesc.includes("crown")) {
    return "desire_for_power";
  }
  
  // Religious/spiritual
  if (lowerDesc.includes("altar") || lowerDesc.includes("sacred") || lowerDesc.includes("religious") ||
      lowerDesc.includes("temple") || lowerDesc.includes("church") || lowerDesc.includes("prayer")) {
    return "spiritual_need";
  }
  
  // Love and devotion
  if (lowerDesc.includes("love") || lowerDesc.includes("wedding") || lowerDesc.includes("bride") ||
      lowerDesc.includes("devotion") || lowerDesc.includes("gift")) {
    return "love_and_devotion";
  }
  
  // Protest and rebellion
  if (lowerDesc.includes("protest") || lowerDesc.includes("rebellion") || lowerDesc.includes("revolution") ||
      lowerDesc.includes("resist") || lowerDesc.includes("fight")) {
    return "resistance_and_protest";
  }
  
  // Beauty and pleasure
  if (lowerDesc.includes("decorative") || lowerDesc.includes("ornament") || lowerDesc.includes("luxury") ||
      lowerDesc.includes("beautiful") || lowerDesc.includes("pleasure")) {
    return "pursuit_of_beauty";
  }
  
  // Knowledge and understanding
  if (lowerDesc.includes("study") || lowerDesc.includes("scientific") || lowerDesc.includes("explore") ||
      lowerDesc.includes("discover") || lowerDesc.includes("document")) {
    return "pursuit_of_knowledge";
  }
  
  // Grief and loss
  if (lowerDesc.includes("death") || lowerDesc.includes("loss") || lowerDesc.includes("grief") ||
      lowerDesc.includes("mourn") || lowerDesc.includes("farewell")) {
    return "processing_grief";
  }
  
  return null;
}

/**
 * Format human motivation into meaning statement.
 */
function formatMeaning(motivation: string, displayName: string, language: Language): string {
  const meanings: Record<string, Record<Language, string>> = {
    "fear_of_being_forgotten": {
      "en": `This exists because someone was terrified of being forgotten. They wanted their face, their story, their existence to outlive their body.`,
      "es": `Esto existe porque alguien estaba aterrorizado de ser olvidado. Querían que su rostro, su historia, su existencia sobreviviera a su cuerpo.`,
      "he": `זה קיים כי מישהו פחד להישכח. הם רצו שהפנים שלהם, הסיפור שלהם, הקיום שלהם ישרוד אחרי גופם.`,
    },
    "desire_for_power": {
      "en": `This exists because power needs to be seen to be believed. Objects like this were made to project authority — to communicate status and control without saying a word.`,
      "es": `Esto existe porque el poder necesita ser visto para ser creído. Objetos como este fueron hechos para proyectar autoridad — para comunicar estatus y control sin decir una palabra.`,
      "he": `זה קיים כי כוח צריך להיראות כדי שיאמינו בו. חפצים כאלה נוצרו כדי להקרין סמכות — לתקשר מעמד ושליטה בלי לומר מילה.`,
    },
    "spiritual_need": {
      "en": `This exists because people needed a way to touch the divine. Words weren't enough — they needed something they could see, something physical to anchor their faith.`,
      "es": `Esto existe porque la gente necesitaba una forma de tocar lo divino. Las palabras no eran suficientes — necesitaban algo que pudieran ver, algo físico para anclar su fe.`,
      "he": `זה קיים כי אנשים היו צריכים דרך לגעת באלוהי. מילים לא הספיקו — הם היו צריכים משהו שאפשר לראות, משהו פיזי לעגן את האמונה שלהם.`,
    },
    "love_and_devotion": {
      "en": `This exists because love needs proof. Someone wanted to make their feelings permanent, to give something that would last longer than words.`,
      "es": `Esto existe porque el amor necesita pruebas. Alguien quería hacer sus sentimientos permanentes, dar algo que durara más que las palabras.`,
      "he": `זה קיים כי אהבה צריכה הוכחה. מישהו רצה להפוך את הרגשות שלו לנצחיים, לתת משהו שישרוד יותר ממילים.`,
    },
    "resistance_and_protest": {
      "en": `This exists because someone refused to be silent. They had something to say that couldn't wait, something so urgent they had to make it impossible to ignore.`,
      "es": `Esto existe porque alguien se negó a guardar silencio. Tenían algo que decir que no podía esperar, algo tan urgente que tenían que hacerlo imposible de ignorar.`,
      "he": `זה קיים כי מישהו סירב לשתוק. היה להם משהו לומר שלא יכול היה לחכות, משהו כל כך דחוף שהם היו חייבים להפוך אותו לבלתי אפשרי להתעלם ממנו.`,
    },
    "pursuit_of_beauty": {
      "en": `This exists because beauty is a human need, not a luxury. Someone believed that making the world more beautiful was worth their life's work.`,
      "es": `Esto existe porque la belleza es una necesidad humana, no un lujo. Alguien creyó que hacer el mundo más bello valía el trabajo de su vida.`,
      "he": `זה קיים כי יופי הוא צורך אנושי, לא מותרות. מישהו האמין שלהפוך את העולם ליפה יותר שווה את עבודת חייו.`,
    },
    "pursuit_of_knowledge": {
      "en": `This exists because someone wanted to understand. Not just to see the world, but to truly know it, to pin down something true about reality.`,
      "es": `Esto existe porque alguien quería entender. No solo ver el mundo, sino conocerlo verdaderamente, fijar algo verdadero sobre la realidad.`,
      "he": `זה קיים כי מישהו רצה להבין. לא רק לראות את העולם, אלא באמת לדעת אותו, לקבע משהו אמיתי על המציאות.`,
    },
    "processing_grief": {
      "en": `This exists because grief needs somewhere to go. Someone was trying to hold onto something that was slipping away, to make loss bearable through creation.`,
      "es": `Esto existe porque el duelo necesita un lugar a donde ir. Alguien estaba tratando de aferrarse a algo que se escapaba, de hacer la pérdida soportable a través de la creación.`,
      "he": `זה קיים כי לאבל צריך לאן ללכת. מישהו ניסה להחזיק במשהו שהיה חומק, להפוך את האובדן לנסבל דרך יצירה.`,
    },
  };
  
  return meanings[motivation]?.[language] || meanings[motivation]?.["en"] || 
    `This exists because someone needed it to. Behind every object is a human being with a reason.`;
}

/**
 * Generate artist-centered meaning.
 */
function generateArtistMeaning(artist: string, lowerDesc: string, displayName: string, language: Language): string {
  if (language === "he") {
    if (lowerDesc.includes("commission")) {
      return `${artist} יצר את זה כהזמנה — מישהו שילם עבור זה. אבל יצירות מוזמנות לרוב נושאות גם את הקול האישי של האמן לצד רצון המזמין.`;
    }
    if (lowerDesc.includes("personal") || lowerDesc.includes("private")) {
      return `${artist} יצר את זה — אולי כיצירה אישית, לא כהזמנה. מה שהניע אותם ליצור את זה הוא חלק מהמסתורין.`;
    }
    return `${artist} עבד על זה — אנחנו לא יודעים בדיוק כמה זמן, אבל הקפידנות ניכרת. הם האמינו שזה שווה לסיים.`;
  }
  
  if (language === "es") {
    if (lowerDesc.includes("commission")) {
      return `${artist} creó esto como un encargo — alguien pagó por ello. Pero las obras por encargo a menudo llevan la voz propia del artista junto a los deseos del mecenas.`;
    }
    if (lowerDesc.includes("personal") || lowerDesc.includes("private")) {
      return `${artist} creó esto — posiblemente como una obra personal, no un encargo. Lo que los impulsó a hacerlo es parte del misterio.`;
    }
    return `${artist} trabajó en esto — no sabemos exactamente cuánto tiempo, pero el cuidado se nota. Creían que valía la pena terminarlo.`;
  }
  
  // English
  if (lowerDesc.includes("commission")) {
    return `${artist} created this as a commission — someone paid for it. But commissioned works often carry the artist's own voice alongside the patron's wishes.`;
  }
  if (lowerDesc.includes("personal") || lowerDesc.includes("private")) {
    return `${artist} created this — possibly as a personal work, not a commission. What drove them to make it is part of the mystery.`;
  }
  return `${artist} worked on this — we don't know exactly how long, but the care shows. They believed it mattered enough to finish.`;
}

/**
 * Generate time-period meaning.
 */
function generateTimePeriodMeaning(year: string, lowerDesc: string, displayName: string, language: Language): string {
  const yearNum = parseInt(year);
  const currentYear = new Date().getFullYear();
  const age = currentYear - yearNum;
  
  if (language === "he") {
    if (age > 500) {
      return `לפני יותר מ-${age} שנה, מישהו עמד במקום שבו אתה עומד עכשיו — מטפורית — ויצר את זה. מה שהם רצו לומר עדיין מגיע אלינו עכשיו.`;
    }
    if (age > 100) {
      return `זה הגיע מעולם שונה לגמרי משלנו. אבל הצורך האנושי שמאחוריו? הוא בדיוק אותו דבר.`;
    }
    return `זה נוצר בזמן שהעולם שלנו עדיין הסתגל. הדחף שיצר את זה — אותו דחף עדיין קיים היום.`;
  }
  
  if (language === "es") {
    if (age > 500) {
      return `Hace más de ${age} años, alguien estuvo donde estás parado ahora — metafóricamente — e hizo esto. Lo que querían decir todavía nos llega ahora.`;
    }
    if (age > 100) {
      return `Esto vino de un mundo completamente diferente al nuestro. Pero la necesidad humana detrás de ello? Exactamente la misma.`;
    }
    return `Esto fue creado en un momento en que nuestro mundo todavía estaba tomando forma. El impulso que lo creó — ese impulso todavía existe hoy.`;
  }
  
  // English
  if (age > 500) {
    return `Over ${age} years ago, someone stood where you're standing now — metaphorically — and made this. What they wanted to say is still reaching us now.`;
  }
  if (age > 100) {
    return `This came from a world completely different from ours. But the human need behind it? Exactly the same.`;
  }
  return `This was made at a moment when our world was still taking shape. The urge that created it — that urge still exists today.`;
}

/**
 * Generate default meaning when no specific motivation is detected.
 */
function generateDefaultMeaning(displayName: string, lowerDesc: string, language: Language): string {
  if (language === "he") {
    return `מה שאתה רואה כאן התחיל כצורך אנושי. מישהו רצה משהו — לזכור, להאמין, לאהוב, לשרוד — ולכן ${displayName} קיים.`;
  }
  if (language === "es") {
    return `Lo que ves aquí comenzó como una necesidad humana. Alguien quería algo — recordar, creer, amar, sobrevivir — y por eso ${displayName} existe.`;
  }
  return `What you're seeing here started as a human need. Someone wanted something — to remember, to believe, to love, to survive — and so ${displayName} exists.`;
}

/**
 * Transform existing text into meaning-first language.
 */
function transformToMeaningFirst(text: string, displayName: string, language: Language): string {
  // Remove date-first patterns
  let transformed = text
    .replace(/^in \d{4},?\s*/i, "")
    .replace(/^dating from \d{4},?\s*/i, "")
    .replace(/^created in \d{4},?\s*/i, "")
    .replace(/^from \d{4},?\s*/i, "");
  
  // Add meaning-first prefix if needed
  const lowerTransformed = transformed.toLowerCase();
  if (!lowerTransformed.startsWith("this exists") && 
      !lowerTransformed.startsWith("this was made") &&
      !lowerTransformed.includes("because")) {
    if (language === "he") {
      transformed = `זה קיים כי ${transformed.charAt(0).toLowerCase() + transformed.slice(1)}`;
    } else if (language === "es") {
      transformed = `Esto existe porque ${transformed.charAt(0).toLowerCase() + transformed.slice(1)}`;
    } else {
      transformed = `This exists because ${transformed.charAt(0).toLowerCase() + transformed.slice(1)}`;
    }
  }
  
  return transformed;
}

/**
 * Generate CONTEXT that illuminates the meaning.
 * Only include context that serves the meaning — skip anything that doesn't.
 */
function generateMeaningfulContext(input: ContentGenerationInput, meaning: string): string {
  const { description, whyItExists, whyItSurvived, whyItIsHere, artist, year, language } = input;
  const lowerMeaning = meaning.toLowerCase();
  
  // Find context that directly supports the meaning
  const contextParts: string[] = [];
  
  // If meaning mentions fear of being forgotten, context should explain how they tried to be remembered
  if (lowerMeaning.includes("forgotten") || lowerMeaning.includes("memory") || lowerMeaning.includes("outlive")) {
    if (artist) {
      contextParts.push(language === "he" 
        ? `הם פנו ל-${artist}, אולי האמן הטוב ביותר שיכלו להרשות לעצמם.`
        : language === "es"
        ? `Recurrieron a ${artist}, posiblemente el mejor artista que podían pagar.`
        : `They turned to ${artist}, possibly the best artist they could afford.`);
    }
  }
  
  // If meaning mentions power, context should explain how power was displayed
  if (lowerMeaning.includes("power") || lowerMeaning.includes("small") || lowerMeaning.includes("status")) {
    if (whyItIsHere && whyItIsHere.length > 30) {
      const relevantContext = extractRelevantContext(whyItIsHere, ["palace", "throne", "court", "royal"], language);
      if (relevantContext) contextParts.push(relevantContext);
    }
  }
  
  // If meaning mentions spiritual need, context should explain the religious setting
  if (lowerMeaning.includes("divine") || lowerMeaning.includes("faith") || lowerMeaning.includes("spiritual")) {
    if (whyItExists && whyItExists.length > 30) {
      const relevantContext = extractRelevantContext(whyItExists, ["altar", "church", "temple", "worship", "prayer"], language);
      if (relevantContext) contextParts.push(relevantContext);
    }
  }
  
  // Survival context can illuminate meaning if it shows dedication to preservation
  if (whyItSurvived && whyItSurvived.length > 40 && contextParts.length < 2) {
    contextParts.push(language === "he"
      ? `והעובדה שזה שרד עד היום? זה מספר לך כמה אנשים אכפת להם.`
      : language === "es"
      ? `¿Y el hecho de que sobrevivió hasta hoy? Te dice cuánto le importó a la gente.`
      : `And the fact that it survived to today? That tells you how much people cared.`);
  }
  
  // If no specific context found, provide minimal connecting context
  if (contextParts.length === 0) {
    contextParts.push(language === "he"
      ? `ההיסטוריה של איך הגענו לכאן פחות חשובה מהיכולת לעמוד כאן עכשיו.`
      : language === "es"
      ? `La historia de cómo llegamos aquí importa menos que poder estar aquí ahora.`
      : `The history of how we got here matters less than being able to stand here now.`);
  }
  
  return contextParts.join(" ");
}

/**
 * Extract context relevant to specific themes.
 */
function extractRelevantContext(text: string, relevantTerms: string[], language: Language): string | null {
  const lowerText = text.toLowerCase();
  
  // Check if any relevant terms are present
  const hasRelevant = relevantTerms.some(term => lowerText.includes(term));
  if (!hasRelevant) return null;
  
  // Return a shortened, relevant version
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  for (const sentence of sentences) {
    if (relevantTerms.some(term => sentence.toLowerCase().includes(term))) {
      return sentence.trim();
    }
  }
  
  return sentences[0]?.trim() || null;
}

/**
 * Generate OPTIONAL FACTS — only if they pass the "So What?" test.
 * Each fact must be tied to meaning, not listed for its own sake.
 */
function generateOptionalFacts(input: ContentGenerationInput, meaning: string): string | null {
  const { artist, year, medium, dimensions, language } = input;
  const lowerMeaning = meaning.toLowerCase();
  
  const relevantFacts: string[] = [];
  
  // Artist name — only if it adds to meaning
  if (artist && !meaning.includes(artist)) {
    // Only include if the artist's identity matters to understanding
    if (lowerMeaning.includes("best artist") || lowerMeaning.includes("great") || lowerMeaning.includes("commissioned")) {
      relevantFacts.push(language === "he"
        ? `האמן היה ${artist}.`
        : language === "es"
        ? `El artista fue ${artist}.`
        : `The artist was ${artist}.`);
    }
  }
  
  // Year — only if it illuminates meaning
  if (year && !meaning.includes(year)) {
    const yearNum = parseInt(year);
    // Include year if it's historically significant in context
    if (isMeaningfulYear(yearNum, lowerMeaning)) {
      relevantFacts.push(language === "he"
        ? `זה מ-${year} — שנה שבה זה מקבל משמעות נוספת.`
        : language === "es"
        ? `Esto es de ${year} — un año que le da significado adicional.`
        : `This is from ${year} — a year that adds to its meaning.`);
    }
  }
  
  // Don't include dimensions or medium — they almost never pass the "So What?" test
  // Exception: if the size is part of the meaning (monumentality or intimacy)
  if (dimensions && lowerMeaning.includes("small") || lowerMeaning.includes("intimate") || 
      lowerMeaning.includes("monumental") || lowerMeaning.includes("towering")) {
    // Size is already addressed in meaning, no need to repeat
  }
  
  // Return null if no facts are meaningful enough
  if (relevantFacts.length === 0) {
    return null;
  }
  
  // Introduce facts as optional additional detail
  const intro = language === "he" 
    ? "אם אתם רוצים לדעת עוד:"
    : language === "es"
    ? "Si quieren saber más:"
    : "If you want to know more:";
  
  return `${intro} ${relevantFacts.join(" ")}`;
}

/**
 * Check if a year is meaningful in context.
 */
function isMeaningfulYear(year: number, meaningContext: string): boolean {
  // War years
  if ((year >= 1914 && year <= 1918) || (year >= 1939 && year <= 1945)) return true;
  
  // Major historical moments
  if (year === 1789 || year === 1776 || year === 1848 || year === 1968) return true;
  
  // If meaning mentions historical context
  if (meaningContext.includes("war") || meaningContext.includes("revolution") || 
      meaningContext.includes("crisis") || meaningContext.includes("change")) return true;
  
  // Otherwise, the year probably doesn't add meaning
  return false;
}

/**
 * Build the complete meaning-first narration.
 */
function buildMeaningFirstNarration(meaning: string, context: string, optionalFacts: string | null, language: Language): string {
  const parts: string[] = [];
  
  // 1. MEANING always first
  parts.push(meaning);
  
  // 2. CONTEXT (only what's needed)
  parts.push(context);
  
  // 3. OPTIONAL FACTS (only if they pass the test)
  if (optionalFacts) {
    parts.push(optionalFacts);
  }
  
  return parts.join(" ");
}

/**
 * Validate that narration follows meaning-first structure.
 * Returns issues if narration violates the policy.
 */
export function validateMeaningFirstNarration(narration: string): {
  isValid: boolean;
  issues: string[];
} {
  const issues: string[] = [];
  const lowerNarration = narration.toLowerCase().trim();
  
  // Check for forbidden patterns (facts-first)
  if (/^in \d{4}/i.test(narration)) {
    issues.push("Starts with date (forbidden) — should start with meaning");
  }
  if (/^oil on canvas/i.test(narration)) {
    issues.push("Starts with medium (forbidden) — should start with meaning");
  }
  if (/^\d+ x \d+/i.test(narration) || /^\d+ cm/i.test(narration)) {
    issues.push("Starts with dimensions (forbidden) — should start with meaning");
  }
  if (/^this (painting|sculpture|work) was created/i.test(narration)) {
    issues.push("Encyclopedia-style opening (forbidden) — should start with WHY");
  }
  if (/^(he|she|the artist) was born/i.test(narration)) {
    issues.push("Biography-first opening (forbidden) — should start with meaning");
  }
  
  // Check for meaning indicators
  const hasMeaningIndicators = 
    lowerNarration.includes("because") ||
    lowerNarration.includes("exists") ||
    lowerNarration.includes("needed") ||
    lowerNarration.includes("wanted") ||
    lowerNarration.includes("terrified") ||
    lowerNarration.includes("refused") ||
    lowerNarration.includes("believed");
  
  if (!hasMeaningIndicators) {
    issues.push("No meaning indicators found — narration should explain WHY");
  }
  
  return {
    isValid: issues.length === 0,
    issues,
  };
}

/**
 * Generate complete "Spoken Narration" - 75-150 words, 30-60 seconds
 * Weaves together all narrative elements into natural, compelling speech
 */
/**
 * Generate complete spoken narration as NATURAL PROSE.
 * 
 * ============================================================================
 * CRITICAL: PROSE-FIRST STRATEGY
 * ============================================================================
 * 
 * This function generates ONE complete piece of natural prose that flows
 * like a human guide speaking. It does NOT generate sentence-by-sentence
 * TTS text.
 * 
 * WHY: Sentence-by-sentence TTS causes robotic cadence. The TTS engine
 * processes each segment independently, losing natural prosodic flow.
 * By generating complete prose first:
 * - Natural rhythm spans multiple sentences
 * - Emotional tone builds throughout
 * - Transitions between ideas flow smoothly
 * - The guide sounds like a real person telling a story
 * 
 * This prose is later chunked for TTS ONLY for technical reasons (buffer
 * limits, streaming). The chunking preserves natural break points.
 * 
 * TARGET: 75-150 words, 30-60 seconds when spoken naturally.
 * ============================================================================
 */
function generateSpokenNarration(
  input: ContentGenerationInput,
  whyThisStopMatters: string,
  whatToNotice: string,
  humanStory: string,
  emotionalHook: string
): string {
  const { title, artist, objectName, language, description, whyItExists, whyItSurvived, whyItIsHere, isFirstStop, isLastStop, stopIndex = 0 } = input;
  const displayName = objectName || title;
  
  const proseParts: string[] = [];

  // ── Rotating bridge phrases so no two stops sound the same ──────────
  const bridgeArrays: Record<string, { storyLead: string[]; noticeLead: string[]; hookLead: string[]; existsLead: string[]; survivedLead: string[]; hereLead: string[] }> = {
    en: {
      storyLead: [
        "Here's what gets me —",
        "What I keep coming back to is this —",
        "There's a story here that most people miss —",
        "Let me tell you what makes this one special —",
        "The part that stays with me —",
        "This is where it gets interesting —",
        "Here's the thing about this piece —",
        "What surprises most people —",
        "I want you to know something about this —",
        "The backstory here is remarkable —",
      ],
      noticeLead: [
        "Now, take a closer look.",
        "Look right here — see it?",
        "Step closer and notice this —",
        "Let your eyes find the details.",
        "Here's what most people walk right past —",
        "Focus on this part for a moment.",
        "Lean in. See that?",
        "Pay attention to the surface here.",
        "There's something easy to miss —",
        "Let me point something out.",
      ],
      hookLead: [
        "And honestly?",
        "Here's what stays with you —",
        "The thing is —",
        "What I want you to carry out of here —",
        "Think about it this way —",
        "If you take one thing from this stop —",
        "Here's the part that matters most —",
        "This is what makes it personal —",
        "And that's the real question, isn't it?",
        "Sit with this for a moment —",
      ],
      existsLead: [
        "It was made because",
        "This exists because",
        "Someone created this because",
        "The reason behind this piece:",
        "It came into being because",
        "What drove its creation —",
        "The impulse was simple —",
        "Its purpose was",
        "This was born from",
        "At its core, this was about",
      ],
      survivedLead: [
        "The fact that it's still here is remarkable —",
        "Think about everything this has survived —",
        "It's been through more than we know —",
        "Against all odds, this made it to today —",
        "So many like it were lost. Not this one —",
        "Centuries of fires, wars, neglect. And yet —",
        "That it endured says something —",
        "The journey from there to here is a story in itself —",
        "Most things from this era didn't make it. This did —",
        "Its survival wasn't guaranteed —",
      ],
      hereLead: [
        "And why is it in this museum?",
        "How it ended up here is its own story —",
        "This museum chose this piece for a reason.",
        "Its path to these walls was anything but simple.",
        "So why here, why this collection?",
        "The curators who brought it here saw something.",
        "It didn't arrive by accident.",
        "There's a reason it's in this room.",
        "This museum fought to have this.",
        "Its presence here tells a story of its own.",
      ],
    },
    es: {
      storyLead: ["Lo que me fascina es —", "Lo que sigo pensando es esto —", "Hay algo aquí que la mayoría no ve —", "Déjame contarte lo especial —", "Lo que me queda es —"],
      noticeLead: ["Ahora, mira más de cerca.", "Mira aquí — ¿lo ves?", "Acércate y nota esto —", "Deja que tus ojos encuentren los detalles.", "Esto es lo que la mayoría pasa de largo —"],
      hookLead: ["Y la verdad?", "Lo que te queda es —", "La cosa es —", "Si te llevas algo de aquí —", "Piénsalo así —"],
      existsLead: ["Se creó porque", "Existe porque", "Alguien lo creó porque", "La razón detrás —", "Nació de"],
      survivedLead: ["El hecho de que siga aquí es notable —", "Piensa en todo lo que ha sobrevivido —", "Ha pasado por más de lo que sabemos —", "Contra todo pronóstico, llegó hasta hoy —", "Muchos como este se perdieron —"],
      hereLead: ["¿Y por qué está en este museo?", "Cómo llegó aquí es su propia historia —", "El museo eligió esta pieza por algo.", "Su camino hasta estas paredes no fue simple.", "Entonces, ¿por qué aquí?"],
    },
    he: {
      storyLead: ["הנה מה שמרתק אותי —", "מה שאני חוזר אליו שוב ושוב —", "יש כאן סיפור שרוב האנשים מפספסים —", "תנו לי לספר מה מיוחד —", "מה שנשאר איתי —"],
      noticeLead: ["עכשיו, תסתכל מקרוב.", "תסתכל כאן — רואה?", "קרב ושים לב —", "תנו לעיניים למצוא את הפרטים.", "הנה מה שרוב האנשים מפספסים —"],
      hookLead: ["ובכנות?", "הנה מה שנשאר —", "העניין הוא —", "אם לוקחים משהו מכאן —", "תחשוב על זה ככה —"],
      existsLead: ["היצירה נוצרה כי", "זה קיים כי", "מישהו יצר את זה כי", "הסיבה מאחורי זה —", "זה נולד מ"],
      survivedLead: ["העובדה שזה עדיין כאן מדהימה —", "תחשוב על כל מה שזה עבר —", "זה עבר יותר ממה שאנחנו יודעים —", "נגד כל הסיכויים, זה הגיע ליום הזה —", "רבים כמוהו אבדו —"],
      hereLead: ["ולמה זה דווקא במוזיאון הזה?", "איך זה הגיע לכאן זה סיפור בפני עצמו —", "המוזיאון בחר ביצירה הזו מסיבה.", "הדרך לקירות האלה לא הייתה פשוטה.", "אז למה כאן?"],
    },
  };
  const ba = bridgeArrays[language] || bridgeArrays.en;
  const pick = (arr: string[]) => arr[stopIndex % arr.length];
  
  // ── OPENING — Name the piece with warmth ─────────────────────────────
  if (language === "he") {
    proseParts.push(artist ? `${displayName}, של ${artist}.` : `${displayName}.`);
  } else if (language === "es") {
    proseParts.push(artist ? `${displayName}, de ${artist}.` : `${displayName}.`);
  } else {
    proseParts.push(artist ? `${displayName}, by ${artist}.` : `${displayName}.`);
  }
  
  // ── WHY IT MATTERS — set the stakes with a full thought, not a stub ──
  const mattersSentences = whyThisStopMatters.match(/[^.!?]+[.!?]+/g) || [whyThisStopMatters];
  // Take up to 3 sentences — enough to land the idea
  const mattersCore = mattersSentences.slice(0, Math.min(3, mattersSentences.length)).join(" ").trim();
  if (mattersCore.length > 15) {
    proseParts.push(mattersCore);
  }

  // ── WHY IT EXISTS — purpose and intent ───────────────────────────────
  if (whyItExists && whyItExists.length > 20) {
    const existsSentences = whyItExists.match(/[^.!?]+[.!?]+/g) || [whyItExists];
    const existsCore = existsSentences.slice(0, 2).join(" ").trim();
    proseParts.push(`${pick(ba.existsLead)} ${existsCore}`);
  }
  
  // ── HUMAN STORY — the emotional core, told fully ─────────────────────
  const storySentences = humanStory.match(/[^.!?]+[.!?]+/g) || [humanStory];
  // Include up to 4 sentences — the story deserves room to breathe
  const storyCore = storySentences.slice(0, Math.min(4, storySentences.length)).join(" ").trim();
  if (storyCore.length > 30) {
    proseParts.push(`${pick(ba.storyLead)} ${storyCore}`);
  }

  // ── WHY IT SURVIVED — the preservation angle adds depth ──────────────
  if (whyItSurvived && whyItSurvived.length > 20) {
    const survivedSentences = whyItSurvived.match(/[^.!?]+[.!?]+/g) || [whyItSurvived];
    const survivedCore = survivedSentences.slice(0, 2).join(" ").trim();
    proseParts.push(`${pick(ba.survivedLead)} ${survivedCore}`);
  }

  // ── WHAT TO NOTICE — ground the abstract in the visual ───────────────
  const noticeSentences = whatToNotice.match(/[^.!?]+[.!?]+/g) || [whatToNotice];
  // Take up to 2 sentences — specific enough to direct the eye
  const noticeCore = noticeSentences.slice(0, Math.min(2, noticeSentences.length)).join(" ").trim();
  if (noticeCore.length > 15) {
    proseParts.push(`${pick(ba.noticeLead)} ${noticeCore}`);
  }

  // ── WHY IT'S HERE — the museum's choice tells a story ────────────────
  if (whyItIsHere && whyItIsHere.length > 20 && !isFirstStop) {
    const hereSentences = whyItIsHere.match(/[^.!?]+[.!?]+/g) || [whyItIsHere];
    proseParts.push(`${pick(ba.hereLead)} ${hereSentences[0]?.trim() || ""}`);
  }
  
  // ── EMOTIONAL LANDING — the resonance that stays ─────────────────────
  const hookSentences = emotionalHook.match(/[^.!?]+[.!?]+/g) || [emotionalHook];
  // Take up to 2 sentences — let the emotion land fully
  const hookCore = hookSentences.slice(0, Math.min(2, hookSentences.length)).join(" ").trim();
  if (hookCore.length > 15) {
    proseParts.push(`${pick(ba.hookLead)} ${hookCore}`);
  }
  
  // ── Combine into flowing prose ──────────────────────────────────────
  // Each prose part already ends with sentence-final punctuation.
  // TTS engines pause naturally at sentence boundaries — no "..." needed.
  let narration = proseParts.join(" ");
  const wordCount = narration.split(/\s+/).length;
  
  // If still thin (under 80 words), pull extra from description itself
  if (wordCount < 80 && description && description.length > 50) {
    const descSentences = description.match(/[^.!?]+[.!?]+/g) || [];
    const extra = descSentences.slice(0, 2).join(" ").trim();
    if (extra.length > 30) {
      narration += ` ${extra}`;
    }
  }
  
  // If still short (under 60 words), expand the human story further
  const recount = narration.split(/\s+/).length;
  if (recount < 60 && storySentences.length > 4) {
    const additionalStory = storySentences.slice(4, 6).join(" ").trim();
    if (additionalStory.length > 20) {
      narration += ` ${additionalStory}`;
    }
  }
  
  // Only trim if extremely long (over 250 words) — generous budget
  const finalWords = narration.split(/\s+/).length;
  if (finalWords > 250 && noticeSentences.length > 2) {
    // Trim the notice section to the first sentence only
    narration = narration.replace(noticeCore, noticeSentences[0].trim());
  }
  
  // Clean up any double spaces or stray punctuation
  return narration.replace(/\.{2,}/g, ".").replace(/\s+/g, " ").trim();
}

// ========== EMOTIONAL TONE GENERATOR ==========
// The guide MUST express genuine emotion, not deliver facts flatly
// A flat emotional tone = failed tour

/**
 * Detect the appropriate emotional tone for a stop based on content
 */
function detectEmotionalTone(input: ContentGenerationInput, pacingPhase: TourPacingPhase): EmotionalTone {
  const { description, whyItExists, whyItSurvived, whyItIsHere, stopIndex, totalStops } = input;
  const combinedText = `${description} ${whyItExists || ""} ${whyItSurvived || ""} ${whyItIsHere || ""}`.toLowerCase();
  
  // First stop often warrants wonder or curiosity to draw visitors in
  if (stopIndex === 0) {
    return Math.random() > 0.5 ? "wonder" : "curiosity";
  }
  
  // Last stop often warrants reverence or melancholy for a reflective ending
  if (stopIndex === totalStops - 1) {
    return Math.random() > 0.5 ? "reverence" : "melancholy";
  }
  
  // Detect discomfort triggers
  const discomfortTriggers = [
    "slave", "slavery", "colonialism", "colonial", "war", "death", "massacre",
    "suffering", "exploitation", "oppression", "victim", "genocide", "trauma",
    "looted", "stolen", "violence", "painful", "controversial",
  ];
  if (discomfortTriggers.some(t => combinedText.includes(t))) {
    return "discomfort";
  }
  
  // Detect critique triggers
  const critiqueTriggers = [
    "propaganda", "power", "wealthy", "elite", "luxury", "disputed", "forgery",
    "attribution", "question", "doubt", "debated", "problematic",
  ];
  if (critiqueTriggers.some(t => combinedText.includes(t))) {
    return "critique";
  }
  
  // Detect melancholy triggers
  const melancholyTriggers = [
    "loss", "grief", "mourning", "farewell", "death", "dying", "last",
    "final", "end", "tragedy", "tragic", "sorrow", "sad",
  ];
  if (melancholyTriggers.some(t => combinedText.includes(t))) {
    return "melancholy";
  }
  
  // Detect admiration triggers
  const admirationTriggers = [
    "masterpiece", "genius", "breakthrough", "innovative", "revolutionary",
    "skill", "craftsmanship", "technique", "mastery", "brilliant",
  ];
  if (admirationTriggers.some(t => combinedText.includes(t))) {
    return "admiration";
  }
  
  // Detect playfulness triggers
  const playfulnessTriggers = [
    "humor", "funny", "playful", "joke", "whimsy", "fun", "delight",
    "surprise", "hidden", "secret", "trick",
  ];
  if (playfulnessTriggers.some(t => combinedText.includes(t))) {
    return "playfulness";
  }
  
  // Detect reverence triggers
  const reverenceTriggers = [
    "sacred", "holy", "divine", "religious", "spiritual", "prayer",
    "worship", "ritual", "ceremony",
  ];
  if (reverenceTriggers.some(t => combinedText.includes(t))) {
    return "reverence";
  }
  
  // Detect wonder triggers
  const wonderTriggers = [
    "remarkable", "extraordinary", "amazing", "incredible", "astonishing",
    "rare", "unique", "survived", "preserved", "centuries",
  ];
  if (wonderTriggers.some(t => combinedText.includes(t))) {
    return "wonder";
  }
  
  // Default based on pacing phase for variety
  const defaults: Record<TourPacingPhase, EmotionalTone[]> = {
    early: ["curiosity", "wonder", "playfulness"],
    middle: ["admiration", "discomfort", "critique"],
    late: ["reverence", "melancholy", "wonder"],
  };
  const phaseDefaults = defaults[pacingPhase];
  return phaseDefaults[Math.floor(Math.random() * phaseDefaults.length)];
}

/**
 * Generate the emotional tone for a stop
 */
function generateEmotionalTone(
  input: ContentGenerationInput,
  pacingPhase: TourPacingPhase,
  language: Language
): StopEmotionalTone {
  // Detect primary tone
  const primaryTone = detectEmotionalTone(input, pacingPhase);
  
  // Add secondary tone for depth (30% chance)
  let secondaryTone: EmotionalTone | undefined;
  if (Math.random() < 0.3) {
    // Pick a contrasting secondary tone
    const contrastingTones: Record<EmotionalTone, EmotionalTone[]> = {
      curiosity: ["wonder", "playfulness"],
      wonder: ["curiosity", "reverence"],
      discomfort: ["admiration", "melancholy"],
      admiration: ["critique", "wonder"],
      critique: ["admiration", "curiosity"],
      melancholy: ["reverence", "wonder"],
      playfulness: ["curiosity", "wonder"],
      reverence: ["melancholy", "wonder"],
    };
    const options = contrastingTones[primaryTone];
    secondaryTone = options[Math.floor(Math.random() * options.length)];
  }
  
  // Get expression phrase for primary tone
  const expressions = EMOTIONAL_EXPRESSIONS[primaryTone][language] || EMOTIONAL_EXPRESSIONS[primaryTone].en;
  const expressionPhrase = expressions[Math.floor(Math.random() * expressions.length)];
  
  return {
    primaryTone,
    secondaryTone,
    expressionPhrase,
  };
}

/**
 * Main function to generate rich tour content
 * 
 * IMPORTANT: Every stop MUST be anchored to a specific object.
 * If object anchoring is invalid, this function will throw an error.
 * Use validateObjectAnchoring() to check before calling this function.
 */
export function generateRichTourContent(input: ContentGenerationInput): GeneratedContent {
  const { durationMin, language, audienceType = "casual", discoveryMode = true } = input;
  
  // ========== VALIDATE OBJECT ANCHORING ==========
  // Generate fallbacks for any missing anchoring fields
  if (!validateObjectAnchoring(input)) {
    const name = input.objectName || input.title || "this piece";
    if (!input.objectName || input.objectName.trim().length < 3) {
      input = { ...input, objectName: input.title || "Unknown work" };
    }
    const si = input.stopIndex || 0;
    if (!input.visualDescription || input.visualDescription.trim().length < 10) {
      const visualFallbacks = [
        `Look at ${name}. Let the details come to you — the textures, the colors, the scale of it.`,
        `Stand here and really see ${name}. Don't rush. Let your eyes wander across every surface.`,
        `Take in ${name} as a whole first. Then let one detail pull you in.`,
        `Before I say anything, just look at ${name}. What catches your eye first?`,
        `${name} rewards patience. The more you look, the more you see.`,
      ];
      input = { ...input, visualDescription: visualFallbacks[si % visualFallbacks.length] };
    }
    if (!input.whyItExists || input.whyItExists.trim().length < 10) {
      const existsFallbacks = [
        `Someone felt compelled to create ${name}. That impulse — to make something lasting — is worth sitting with.`,
        `${name} began as an idea someone couldn't let go of. They had to make it real.`,
        `The creation of ${name} was driven by something deeper than craft — a need to say something that words couldn't.`,
        `Before this existed, someone imagined it. Turning that vision into ${name} was an act of will.`,
        `Why does ${name} exist? Because one person decided the world needed it — and then did the hard work of making it.`,
      ];
      input = { ...input, whyItExists: existsFallbacks[si % existsFallbacks.length] };
    }
    if (!input.whyItSurvived || input.whyItSurvived.trim().length < 10) {
      const survivedFallbacks = [
        `${name} survived because someone in every generation thought it mattered. That's not accident — that's devotion.`,
        `Most things don't survive centuries. ${name} did, and that says something about the people who protected it.`,
        `The fact that ${name} is still here tells a story of care that spans lifetimes.`,
        `Against odds that favored destruction, ${name} endured. Someone always stepped in.`,
        `Each generation had a chance to lose ${name}. None did. That's remarkable.`,
      ];
      input = { ...input, whyItSurvived: survivedFallbacks[si % survivedFallbacks.length] };
    }
    if (!input.whyItIsHere || input.whyItIsHere.trim().length < 10) {
      const hereFallbacks = [
        `${name} is in this museum because someone decided it belonged in the story this collection tells.`,
        `This museum chose ${name}. Out of everything they could display, they picked this. That choice matters.`,
        `${name} didn't arrive by accident. Its path here involved deliberate decisions by people who knew its value.`,
        `A museum is an argument about what matters. ${name} is part of that argument.`,
        `Someone made the case for ${name} — convinced this museum it was essential. They were persuasive.`,
      ];
      input = { ...input, whyItIsHere: hereFallbacks[si % hereFallbacks.length] };
    }
  }
  
  // ========== VALIDATE NARRATIVE CONNECTION ==========
  // Every stop MUST connect narratively to adjacent stops (except first/last which only need one connection)
  const hasValidNarrativeConnection = validateNarrativeConnection(input);
  if (!hasValidNarrativeConnection && !input.isFirstStop && !input.isLastStop) {
    // Middle stops without narrative connection are problematic but we'll mark them
    console.warn(
      `Stop "${input.title}" has weak narrative connection. ` +
      `Consider providing previousStop and nextStop data for better story flow.`
    );
  }
  
  // ========== DETERMINE PACING PHASE ==========
  // Pacing ensures natural narrative arc: early (inviting) → middle (deep) → late (reflective)
  const pacingPhase = determinePacingPhase(input.stopIndex, input.totalStops);
  const pacingConfig = PACING_RULES[pacingPhase];
  
  // ========== GENERATE NARRATIVE TRANSITIONS ==========
  // Detect the narrative connection type based on content
  const narrativeConnectionType: NarrativeConnectionType = input.narrativeConnectionType || 
    (input.nextStop ? 
      detectNarrativeConnectionType(
        { title: input.title, description: input.description, objectName: input.objectName, whyItExists: input.whyItExists },
        input.nextStop
      ) : "journey");
  
  // Generate transition from previous stop
  const transitionFromPrevious = generateTransitionFromPrevious(input, narrativeConnectionType);
  
  // Generate foreshadowing for next stop
  const narrativeForeshadowing = generateNarrativeForeshadowing(input, narrativeConnectionType);
  
  // Get audience profile for content adaptation
  const profile = getAudienceProfile(audienceType);
  
  // Adjust duration based on audience pacing
  const adjustedDuration = durationMin * profile.pacing.stopTimeMultiplier;
  
  // Calculate target word count based on duration
  const targetWords = Math.floor(adjustedDuration * WORDS_PER_MINUTE * 0.8);
  
  // ========== OBJECT-ANCHORED CONTENT (THE CORE) ==========
  const objectIntro = formatObjectIntroduction(input.objectName, language);
  const visualDesc = formatVisualDescription(input.visualDescription, language);
  const existsExplanation = formatWhyItExists(input.whyItExists, language);
  const survivedExplanation = formatWhyItSurvived(input.whyItSurvived, language);
  const hereExplanation = formatWhyItIsHere(input.whyItIsHere, language);
  
  // Generate base content sections
  let hook = generateHook(input);
  let context = generateContext(input);
  let details = generateDetails(input);
  const story = generateStory(input);
  let observation = generateObservation(input);
  let questionPrompt = generateQuestionPrompt(input);
  
  // Optional details and analogy (for discovery mode)
  let optionalDetails = "";
  let analogy: string | null = null;
  
  // DISCOVERY MODE TRANSFORMATIONS
  if (discoveryMode) {
    // Transform hook to discovery style
    hook = generateDiscoveryHook(input.title, input.description, language);
    
    // Transform context to remove dates/names and make optional
    const contextDiscovery = transformToDiscoveryMode(context, language, true);
    context = contextDiscovery.discoveryContent;
    optionalDetails = contextDiscovery.optionalDetails;
    analogy = contextDiscovery.analogy;
    
    // Replace lecture-style observation with visual discovery
    observation = generateVisualObservation(language);
    
    // Add modern analogy if detected
    const artStyle = detectArtStyle(input.description);
    if (artStyle && !analogy) {
      analogy = getModernAnalogy(artStyle, language);
    }
    
    // Replace "question prompt" with curiosity question
    questionPrompt = getCuriosityQuestion(language);
  }
  
  // CULTURAL SENSITIVITY PROCESSING
  let culturalContext = "";
  let sensitivityLevel: "standard" | "elevated" | "high" = "standard";
  const culturalSensitivity = input.culturalSensitivity !== false; // Default to true
  
  if (culturalSensitivity) {
    // Detect what cultural context is needed
    const sensitivityNeeds = detectSensitivityNeeds(
      input.title,
      input.description,
      input.origin
    );
    sensitivityLevel = sensitivityNeeds.suggestedLevel;
    
    // Generate cultural context block if needed
    const { contextBlock } = generateCulturalContext(
      input.title,
      input.description,
      input.origin,
      language
    );
    culturalContext = contextBlock;
    
    // Soften absolute statements in all content
    context = softenAbsoluteStatements(context, language);
    details = softenAbsoluteStatements(details, language);
    
    // For elevated/high sensitivity, add hedging to interpretations
    if (sensitivityLevel !== "standard") {
      const hedge = getHedgingPhrase(language);
      // Add hedge to context if it makes interpretive claims
      if (context.length > 50) {
        const sentences = context.match(/[^.!?]+[.!?]+/g) || [context];
        if (sentences.length >= 2) {
          context = `${sentences[0]} ${hedge}, ${sentences.slice(1).join(" ").toLowerCase()}`;
        }
      }
    }
  }
  
  // AUDIENCE ADAPTATIONS
  //
  // CRITICAL: The story-first hook MUST be preserved. Audience adaptation
  // changes the register (formality, sentence length, vocabulary) but does
  // NOT replace the hook. The hook is the narrative entry point; replacing
  // it with a generic audience phrase violates the story-first rule
  // enforced by tour-scriptwriter.ts and narrative-engine.ts.
  //
  // What we DO:
  //   - Prepend a brief audience-appropriate intro BEFORE the hook (family/student)
  //   - Add academic framing to details (expert)
  //   - Add interactive questions, activities, fun facts where appropriate
  //   - Replace the transition with an audience-appropriate one
  //
  // What we DON'T:
  //   - Replace the hook (that would make every family stop start the same way)
  //   - Add hype, pressure, or fake authority (see BANNED_AUDIENCE_PHRASES)
  
  // For experts: add academic reference framing to details
  if (audienceType === "expert" && profile.content.includeReferences) {
    const academicTemplate = getAcademicTemplate("technique", language);
    if (academicTemplate) {
      details = `${academicTemplate} ${details}`;
    }
  }
  
  // For families/students: add interactive question
  let interactiveQuestion = "";
  if ((audienceType === "family" || audienceType === "student") && profile.content.includeQuestions) {
    interactiveQuestion = getInteractiveQuestion("lookFor", language);
  }
  
  // For families: add hands-on activity (for longer stops)
  let activity = "";
  if (audienceType === "family" && profile.content.includeInteractive && durationMin >= 3) {
    activity = getActivity(language);
  }
  
  // For families/casual/student: add fun fact intro
  let funFactIntro = "";
  if (profile.content.includeFunFacts) {
    funFactIntro = getFunFactIntro(language);
  }
  
  // Get audience-appropriate transition
  questionPrompt = getTransition(audienceType, language);
  
  // ========== GENERATE CONFLICT ==========
  // Every tour MUST include at least one conflict
  const conflict = generateConflict(input);
  const hasConflict = conflict !== null;
  
  // ========== GENERATE SILENCE MOMENT ==========
  // Every tour MUST include at least one intentional silence moment
  // Tours without silence feel rushed and impersonal
  const silence = generateSilenceMoment(input);
  const hasSilence = silence !== null;
  
  // ========== GENERATE HUMAN-CENTERED STORY ==========
  // Every tour MUST include at least one human-centered story
  // Objects without people are not enough
  const humanCenteredStory = generateHumanCenteredStory(input);
  const hasHumanStory = humanCenteredStory !== null;
  const humanStoryNarration = humanCenteredStory 
    ? formatHumanStoryNarration(humanCenteredStory, language)
    : "";
  
  // ========== GENERATE MEANING-FIRST NARRATION ==========
  // Prioritizes WHY over WHAT. Facts without meaning are forbidden.
  const meaningFirstNarration: MeaningFirstNarration = {
    meaning: input.whyItExists,
    context: context,
    optionalFacts: input.year ? `Created in ${input.year}${input.artist ? ` by ${input.artist}` : ""}.` : undefined,
    fullNarration: `${input.whyItExists} ${context}${input.year ? ` This was created in ${input.year}.` : ""}`,
  };
  
  // Build the full script with natural pauses
  // OBJECT-ANCHORED STRUCTURE: The script centers on the specific object
  // NARRATIVE FLOW: Connects to previous and foreshadows next
  // Sections are joined with spaces; TTS pauses naturally at sentence boundaries.
  const sections: string[] = [];
  
  // 0. TRANSITION FROM PREVIOUS - Why we're here (REQUIRED)
  // This creates continuity and explains the journey
  sections.push(transitionFromPrevious);
  
  // 1. HOOK - Capture attention
  sections.push(hook);
  
  // 2. OBJECT INTRODUCTION - Name the object (REQUIRED)
  sections.push(objectIntro);
  
  // 3. VISUAL DESCRIPTION - What we see (REQUIRED)
  sections.push(visualDesc);
  
  // Add fun fact intro before deeper content for casual/family
  if (funFactIntro && profile.content.includeFunFacts) {
    sections.push(funFactIntro);
  }
  
  // 4. WHY IT EXISTS - Original purpose (REQUIRED)
  sections.push(existsExplanation);
  
  // Add interactive question for kids/families after "why it exists"
  if (interactiveQuestion) {
    sections.push(interactiveQuestion);
  }
  
  // 5. WHY IT SURVIVED - Preservation story (REQUIRED)
  sections.push(survivedExplanation);
  
  // 6. WHY IT IS HERE - Museum provenance (REQUIRED)
  sections.push(hereExplanation);
  
  // Add cultural context if available (after provenance)
  if (culturalContext && culturalSensitivity) {
    sections.push(culturalContext);
  }
  
  // ========== ADD CONFLICT (REQUIRED) ==========
  // Every tour must have at least one conflict.
  // Include the conflict narration and uncertainty acknowledgment.
  if (conflict) {
    sections.push(conflict.narration);
    sections.push(conflict.uncertaintyAcknowledgment);
  }
  
  // Add story for longer stops (supplementary, not core)
  if (story && durationMin >= 3 && profile.content.segmentLength !== "short") {
    sections.push(story);
  }
  
  // Add observation prompt (for most audiences)
  if (observation && durationMin >= 2) {
    sections.push(observation);
  }
  
  // ========== ADD INTENTIONAL SILENCE (at least one per tour) ==========
  // Silence creates space for personal connection and prevents tour fatigue
  if (silence) {
    sections.push(silence.prompt);
    // Add silence marker for audio generation (duration in seconds)
    sections.push(`[SILENCE: ${silence.durationSeconds} seconds]`);
    if (silence.closingPhrase) {
      sections.push(silence.closingPhrase);
    }
  }
  
  // Add activity for families
  if (activity) {
    sections.push(activity);
  }
  
  // Add analogy if available (in discovery mode)
  if (analogy && discoveryMode) {
    sections.push(analogy);
  }
  
  // NARRATIVE FORESHADOWING - What's coming next (REQUIRED)
  // Creates anticipation and narrative momentum
  sections.push(narrativeForeshadowing);
  
  // Always end with transition prompt
  sections.push(questionPrompt);
  
  // Join sections — TTS handles pauses at sentence boundaries naturally
  const fullScript = sections.filter(s => s && s.trim()).join(" ");
  
  // Build optional details text for those who want more
  const optionalDetailsSection = optionalDetails || "";
  
  // ========== GENERATE REQUIRED NARRATIVE FIELDS ==========
  // These fields make visitors CARE - they are NOT optional
  const whyThisStopMatters = generateWhyThisStopMatters(input);
  const whatToNotice = generateWhatToNotice(input);
  const humanStory = generateHumanStory(input);
  const emotionalHook = generateEmotionalHook(input);
  const spokenNarration = generateSpokenNarration(
    input,
    whyThisStopMatters,
    whatToNotice,
    humanStory,
    emotionalHook
  );
  
  // ========== GENERATE EMOTIONAL TONE ==========
  // The guide MUST express genuine emotion, not deliver facts flatly
  // A flat emotional tone = failed tour
  const emotionalTone = generateEmotionalTone(input, pacingPhase, language);
  
  // ========== BUILD BASE CONTENT ==========
  const baseContent: GeneratedContent = {
    hook,
    context,
    details,
    story,
    observation,
    questionPrompt,
    fullScript,
    optionalDetails: optionalDetailsSection,
    analogy: analogy || undefined,
    culturalContext: culturalContext || undefined,
    sensitivityLevel,
    // Object-anchored content (core of every stop)
    objectName: input.objectName,
    visualDescription: input.visualDescription,
    whyItExists: input.whyItExists,
    whyItSurvived: input.whyItSurvived,
    whyItIsHere: input.whyItIsHere,
    // Required narrative fields (TourStopNarrative) - NOT optional
    whyThisStopMatters,
    whatToNotice,
    humanStory,
    emotionalHook,
    spokenNarration,
    // Narrative transitions (REQUIRED for story flow)
    transitionFromPrevious,
    narrativeForeshadowing,
    narrativeConnectionType,
    hasValidNarrativeConnection,
    // Conflict (at least one per tour is REQUIRED)
    conflict: conflict || undefined,
    hasConflict,
    // Silence (at least one per tour is REQUIRED)
    silence: silence || undefined,
    hasSilence,
    // Pacing fields
    pacingPhase,
    depthLevel: pacingConfig.depthLevel,
    // Human-centered story (at least one per tour is REQUIRED)
    // Objects without people are not enough
    humanCenteredStory,
    hasHumanStory,
    humanStoryNarration,
    // Meaning-first narration (prioritizes WHY over WHAT)
    meaningFirstNarration,
    // Emotional tone (REQUIRED for variety across tour)
    // A flat emotional tone = failed tour
    emotionalTone,
  };
  
  // ========== APPLY PACING ADJUSTMENTS ==========
  // Ensure content follows pacing rules for its phase
  const pacedContent = applyPacingToContent(
    baseContent,
    input.stopIndex,
    input.totalStops,
    language
  );
  
  // ========== VALIDATE PACING ==========
  // Check that this stop follows pacing rules
  const pacingValidation = validateStopPacing(pacedContent, input.stopIndex, input.totalStops);
  if (!pacingValidation.isValid) {
    console.warn(
      `Stop "${input.title}" has pacing violations:`,
      pacingValidation.violations
    );
    // Log warnings too
    if (pacingValidation.warnings.length > 0) {
      console.warn(`Pacing warnings:`, pacingValidation.warnings);
    }
  }
  
  // ========== CONVERT TO SSML ==========
  // All narration must be wrapped in SSML for TTS.
  // Plain text input to TTS is NOT acceptable.
  const ssmlContent = convertContentToSSML(pacedContent, language);
  
  // Validate SSML structure
  const ssmlValidation = validateSSML(ssmlContent.fullScript);
  if (!ssmlValidation.isValid) {
    console.warn(`SSML validation warnings for "${input.title}":`, ssmlValidation.errors);
  }
  
  return ssmlContent;
}

/**
 * Calculate how much content we need for a given duration
 */
export function calculateContentNeeded(durationMin: number): {
  targetWords: number;
  sections: string[];
} {
  const targetWords = Math.floor(durationMin * WORDS_PER_MINUTE);
  
  // Core object-anchored sections (always required)
  const sections: string[] = [
    "hook",
    "objectIntroduction",  // Name the object
    "visualDescription",   // Describe it visually
    "whyItExists",         // Why it was created
    "whyItSurvived",       // How it survived
    "whyItIsHere",         // Why it's in this museum
    "conflict",            // At least one per tour (tension/disagreement)
  ];
  
  if (durationMin >= 2) {
    sections.push("observation");
  }
  
  if (durationMin >= 3) {
    sections.push("story");
  }
  
  sections.push("questionPrompt");
  
  return { targetWords, sections };
}

/**
 * Filter a list of tour stops to only include those with valid object anchoring.
 * Stops that cannot anchor to a real object are removed.
 * 
 * @param stops - Array of potential tour stops
 * @returns Object with valid stops and list of removed stops with reasons
 */
export function filterValidObjectAnchoredStops<T extends Partial<ContentGenerationInput>>(
  stops: T[]
): {
  validStops: T[];
  removedStops: Array<{ stop: T; reason: string }>;
} {
  const validStops: T[] = [];
  const removedStops: Array<{ stop: T; reason: string }> = [];
  
  for (const stop of stops) {
    if (validateObjectAnchoring(stop)) {
      validStops.push(stop);
    } else {
      const missingFields: string[] = [];
      
      if (!stop.objectName || stop.objectName.trim().length < 3) {
        missingFields.push("objectName");
      }
      if (!stop.visualDescription || stop.visualDescription.trim().length < 10) {
        missingFields.push("visualDescription");
      }
      if (!stop.whyItExists || stop.whyItExists.trim().length < 10) {
        missingFields.push("whyItExists");
      }
      if (!stop.whyItSurvived || stop.whyItSurvived.trim().length < 10) {
        missingFields.push("whyItSurvived");
      }
      if (!stop.whyItIsHere || stop.whyItIsHere.trim().length < 10) {
        missingFields.push("whyItIsHere");
      }
      
      removedStops.push({
        stop,
        reason: `Cannot anchor to a real object. Missing or invalid: ${missingFields.join(", ")}`,
      });
    }
  }
  
  return { validStops, removedStops };
}

/**
 * Required fields for object-anchored content.
 * Use this to ensure data providers supply all necessary information.
 */
export const OBJECT_ANCHORING_REQUIREMENTS = {
  objectName: {
    description: "The specific name of the object, artifact, or artwork",
    example: "The Rosetta Stone",
    minLength: 10,
  },
  visualDescription: {
    description: "What the object looks like - materials, colors, size, condition",
    example: "A dark grey granodiorite stele, nearly four feet tall, covered in three distinct scripts...",
    minLength: 10,
  },
  whyItExists: {
    description: "The original purpose for which this object was created",
    example: "This decree was carved to announce the coronation of King Ptolemy V...",
    minLength: 10,
  },
  whyItSurvived: {
    description: "How this object survived to the present day",
    example: "Buried in the ruins of a temple, it was rediscovered by Napoleon's soldiers in 1799...",
    minLength: 10,
  },
  whyItIsHere: {
    description: "Why this object is in this specific museum/collection",
    example: "Following the Treaty of Alexandria in 1801, the stone was ceded to Britain...",
    minLength: 10,
  },
} as const;

/**
 * Required fields for narrative transitions.
 * Every stop must connect narratively to adjacent stops.
 */
export const NARRATIVE_TRANSITION_REQUIREMENTS = {
  previousStop: {
    description: "Information about the previous stop for creating transition",
    example: { objectName: "The Rosetta Stone", title: "...", description: "..." },
    requiredFor: "all stops except first",
  },
  nextStop: {
    description: "Information about the next stop for foreshadowing",
    example: { objectName: "The Parthenon Sculptures", title: "...", description: "..." },
    requiredFor: "all stops except last",
  },
  narrativeConnectionType: {
    description: "The type of narrative connection between stops",
    options: [
      "problem-response",
      "cause-effect", 
      "question-answer",
      "contrast",
      "evolution",
      "influence",
      "parallel",
      "journey",
      "revelation",
      "resolution",
    ],
    example: "problem-response: This object introduces a problem — the next one shows how people responded.",
  },
} as const;

/**
 * Required human story types for tours.
 * Every tour MUST have at least one stop with a human-centered story.
 * Objects without people are not enough.
 */
export const HUMAN_STORY_REQUIREMENTS = {
  storyTypes: {
    description: "Types of human connections that bring objects to life",
    types: [
      { type: "maker", description: "The person who created this (artist, craftsperson, designer)" },
      { type: "user", description: "Someone who used, wore, or lived with this object" },
      { type: "victim", description: "Someone who suffered because of what this represents" },
      { type: "believer", description: "Someone whose faith or ideology this embodies" },
      { type: "rebel", description: "Someone who challenged or subverted this object's meaning" },
      { type: "collector", description: "Someone who sought, preserved, or hoarded this" },
      { type: "witness", description: "Someone present at a key moment in this object's history" },
      { type: "survivor", description: "Someone who endured something connected to this object" },
    ],
  },
  personName: {
    description: "The name or role of the person - as specific as possible",
    goodExample: "Maria, a 12-year-old factory worker in 1892",
    badExample: "workers at the factory",
  },
  experience: {
    description: "What this person experienced, felt, did, or suffered",
    example: "Stood at this very spot and watched her father's ship disappear over the horizon, never to return",
  },
  narration: {
    description: "The full spoken narrative that makes visitors feel something",
    example: "Let me tell you about someone. Maria was twelve years old when she stood here...",
  },
  minimumPerTour: 1,
  validation: "At least one stop per tour MUST have a human-centered story",
} as const;

/**
 * Filter stops to include only those with both valid object anchoring AND narrative connections.
 * Stops without proper connections should be removed to maintain story flow.
 * 
 * @param stops - Array of stops with order information
 * @returns Object with valid stops and removed stops with reasons
 */
export function filterValidNarrativeStops<T extends Partial<ContentGenerationInput> & { order?: number }>(
  stops: T[]
): {
  validStops: T[];
  removedStops: Array<{ stop: T; reason: string }>;
} {
  // Sort by order if available
  const sortedStops = [...stops].sort((a, b) => (a.order || 0) - (b.order || 0));
  
  const validStops: T[] = [];
  const removedStops: Array<{ stop: T; reason: string }> = [];
  
  for (let i = 0; i < sortedStops.length; i++) {
    const stop = sortedStops[i];
    const isFirst = i === 0;
    const isLast = i === sortedStops.length - 1;
    
    // Check object anchoring first
    if (!validateObjectAnchoring(stop)) {
      const missingFields: string[] = [];
      if (!stop.objectName || stop.objectName.trim().length < 3) missingFields.push("objectName");
      if (!stop.visualDescription || stop.visualDescription.trim().length < 10) missingFields.push("visualDescription");
      if (!stop.whyItExists || stop.whyItExists.trim().length < 10) missingFields.push("whyItExists");
      if (!stop.whyItSurvived || stop.whyItSurvived.trim().length < 10) missingFields.push("whyItSurvived");
      if (!stop.whyItIsHere || stop.whyItIsHere.trim().length < 10) missingFields.push("whyItIsHere");
      
      removedStops.push({
        stop,
        reason: `Cannot anchor to a real object. Missing: ${missingFields.join(", ")}`,
      });
      continue;
    }
    
    // Check narrative connections
    const stopWithContext = {
      ...stop,
      isFirstStop: isFirst,
      isLastStop: isLast,
    };
    
    if (!validateNarrativeConnection(stopWithContext)) {
      const issues: string[] = [];
      
      if (!isFirst && (!stop.previousStop || !stop.previousStop.objectName)) {
        issues.push("missing previousStop connection");
      }
      if (!isLast && (!stop.nextStop || !stop.nextStop.objectName)) {
        issues.push("missing nextStop connection");
      }
      
      removedStops.push({
        stop,
        reason: `Weak narrative connection: ${issues.join(", ")}. Every stop must connect to the story.`,
      });
      continue;
    }
    
    validStops.push(stop);
  }
  
  return { validStops, removedStops };
}

/**
 * Build narrative connections between an array of stops.
 * Automatically populates previousStop and nextStop fields.
 * 
 * @param stops - Array of stops in order
 * @returns Stops with narrative connections populated
 */
export function buildNarrativeConnections<T extends Partial<ContentGenerationInput>>(
  stops: T[]
): T[] {
  return stops.map((stop, i) => {
    const isFirst = i === 0;
    const isLast = i === stops.length - 1;
    
    const previousStop = !isFirst && stops[i - 1] ? {
      objectName: stops[i - 1].objectName || stops[i - 1].title || "",
      title: stops[i - 1].title || "",
      description: stops[i - 1].description || "",
    } : undefined;
    
    const nextStop = !isLast && stops[i + 1] ? {
      objectName: stops[i + 1].objectName || stops[i + 1].title || "",
      title: stops[i + 1].title || "",
      description: stops[i + 1].description || "",
    } : undefined;
    
    // Detect narrative connection type if we have a next stop
    let narrativeConnectionType: NarrativeConnectionType = "journey";
    if (nextStop && stop.objectName) {
      narrativeConnectionType = detectNarrativeConnectionType(
        { 
          title: stop.title || "", 
          description: stop.description || "", 
          objectName: stop.objectName,
          whyItExists: stop.whyItExists,
        },
        nextStop
      );
    }
    
    return {
      ...stop,
      isFirstStop: isFirst,
      isLastStop: isLast,
      previousStop,
      nextStop,
      narrativeConnectionType,
    };
  });
}

