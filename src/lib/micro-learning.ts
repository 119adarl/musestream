/**
 * Micro-Learning System
 * Breaks dense information into digestible chunks
 * Main idea + supporting detail + optional fun fact
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

export interface MicroLearningChunk {
  mainIdea: string;
  supportingDetail: string;
  funFact?: string;
}

export interface RecapOffer {
  question: string;
  summary: string;
}

/**
 * Break down information into micro-learning chunks
 */
export function createMicroLearningChunk(
  title: string,
  description: string,
  artist?: string,
  language: Language = "en"
): MicroLearningChunk {
  // Extract main idea (first sentence or key concept)
  const sentences = description.match(/[^.!?]+[.!?]+/g) || [description];
  const mainIdea = sentences[0]?.trim() || description.split(".")[0] || description;
  
  // Extract supporting detail (second sentence or additional context)
  const supportingDetail = sentences[1]?.trim() || 
    (sentences.length > 0 ? sentences.slice(1).join(" ").substring(0, 150) : 
    "This piece represents an important moment in art history.");
  
  // Generate fun fact based on content
  const funFact = generateFunFact(title, description, artist, language);
  
  return {
    mainIdea: cleanForSpeech(mainIdea),
    supportingDetail: cleanForSpeech(supportingDetail),
    funFact: funFact ? cleanForSpeech(funFact) : undefined,
  };
}

/**
 * Generate a fun or surprising fact
 */
function generateFunFact(
  title: string,
  description: string,
  artist?: string,
  language: Language = "en"
): string | undefined {
  const text = `${title} ${description} ${artist || ""}`.toLowerCase();
  const facts: FullLanguageRecord<string[]> = langRecord({
    en: [
      "Did you know that many artists of this period worked in complete secrecy, only revealing their techniques to trusted apprentices?",
      "Interestingly, this style was initially rejected by critics but later became one of the most celebrated movements in art history.",
      "Fun fact: The materials used in this piece were so rare that the artist had to wait months for them to arrive.",
      "Here's something surprising: This work was almost destroyed during a fire but was saved by a quick-thinking museum guard.",
      "Did you know? This piece was created during a time when artists were challenging every traditional rule of art.",
    ],
    es: [
      "¿Sabías que muchos artistas de este período trabajaban en completo secreto, revelando sus técnicas solo a aprendices de confianza?",
      "Interesantemente, este estilo fue inicialmente rechazado por los críticos pero luego se convirtió en uno de los movimientos más celebrados en la historia del arte.",
      "Dato curioso: Los materiales utilizados en esta pieza eran tan raros que el artista tuvo que esperar meses para que llegaran.",
      "Aquí hay algo sorprendente: Esta obra casi fue destruida durante un incendio pero fue salvada por un guardia del museo de pensamiento rápido.",
      "¿Sabías? Esta pieza fue creada durante un tiempo en que los artistas estaban desafiando cada regla tradicional del arte.",
    ],
    he: [
      "האם ידעת שאמנים רבים מתקופה זו עבדו בסודיות מוחלטת, וחשפו את הטכניקות שלהם רק לשוליות מהימנים?",
      "מעניין לציין שסגנון זה נדחה בתחילה על ידי מבקרים, אך מאוחר יותר הפך לאחת התנועות המוערכות ביותר בהיסטוריה של האמנות.",
      "עובדה מעניינת: החומרים שהשתמשו בהם ביצירה זו היו כל כך נדירים שהאמן נאלץ לחכות חודשים עד שהגיעו.",
      "הנה משהו מפתיע: היצירה הזו כמעט נהרסה בשריפה אבל נמלטה בזכות שומר מוזיאון בעל חשיבה מהירה.",
      "האם ידעת? היצירה הזו נוצרה בתקופה שבה אמנים אתגרו כל כלל מסורתי של האמנות.",
    ],
  });

  // Check for specific keywords to generate contextual facts
  if (text.includes("monet") || text.includes("impression")) {
    const contextFacts: FullLanguageRecord<string> = langRecord({
      en: "Fun fact: The Impressionists got their name because a critic mocked their style, but the name stuck.",
      es: "Dato curioso: Los impresionistas fueron llamados así porque un crítico se burló de su estilo, pero el nombre se quedó.",
      he: "עובדה מעניינת: האימפרסיוניסטים קיבלו את שמם כי מבקר לעג לסגנונם, אבל השם נשאר.",
    });
    return contextFacts[language];
  }

  if (text.includes("van gogh") || text.includes("ואן גוך")) {
    const contextFacts: FullLanguageRecord<string> = langRecord({
      en: "Did you know Van Gogh only sold one painting during his lifetime, but now his works are among the most valuable in the world?",
      es: "¿Sabías que Van Gogh solo vendió una pintura durante su vida, pero ahora sus obras están entre las más valiosas del mundo?",
      he: "האם ידעת שואן גוך מכר רק ציור אחד בחייו, אבל היום יצירותיו הן מהיקרות בעולם?",
    });
    return contextFacts[language];
  }

  if (text.includes("ancient") || text.includes("egipt") || text.includes("עתיק") || text.includes("מצרים")) {
    const contextFacts: FullLanguageRecord<string> = langRecord({
      en: "Interestingly, many ancient pieces were discovered by accident during excavations for other projects.",
      es: "Interesantemente, muchas piezas antiguas fueron descubiertas por accidente durante excavaciones para otros proyectos.",
      he: "מעניין לציין שפריטים עתיקים רבים התגלו במקרה במהלך חפירות לפרויקטים אחרים.",
    });
    return contextFacts[language];
  }

  if (text.includes("sculpture") || text.includes("mármol") || text.includes("bronce") || text.includes("פסל") || text.includes("שיש") || text.includes("ברונזה")) {
    const contextFacts: FullLanguageRecord<string> = langRecord({
      en: "Fun fact: Ancient sculptors sometimes worked for years on a single piece, perfecting every detail.",
      es: "Dato curioso: Los escultores antiguos a veces trabajaban durante años en una sola pieza, perfeccionando cada detalle.",
      he: "עובדה מעניינת: פסלים עתיקים לפעמים עבדו שנים על יצירה אחת, ושכללו כל פרט.",
    });
    return contextFacts[language];
  }

  // Random fun fact if no specific match
  const options = facts[language];
  return Math.random() < 0.6 ? options[Math.floor(Math.random() * options.length)] : undefined;
}

/**
 * Format micro-learning chunk for speech
 */
export function formatMicroLearningChunk(
  chunk: MicroLearningChunk,
  language: Language = "en"
): string {
  const parts: string[] = [];
  
  // Main idea
  parts.push(chunk.mainIdea);
  
  // Supporting detail
  parts.push(chunk.supportingDetail);
  
  // Fun fact (optional, with transition)
  if (chunk.funFact) {
    const transition = language === "es" ? "Aquí hay algo interesante:" : "Here's something interesting:";
    parts.push(`${transition} ${chunk.funFact}`);
  }
  
  return parts.join(" ");
}

/**
 * Detect if a stop is complex (needs recap)
 */
export function isComplexStop(
  description: string,
  contextSpoken?: string
): boolean {
  const text = `${description} ${contextSpoken || ""}`;
  
  // Consider complex if:
  // - Long description (> 200 chars)
  // - Multiple technical terms
  // - Multiple sentences (> 3)
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [];
  const technicalTerms = text.match(/\b(technique|movement|period|style|method|process|tradition|influence)\b/gi) || [];
  
  return (
    text.length > 200 ||
    sentences.length > 3 ||
    technicalTerms.length > 2
  );
}

/**
 * Generate recap offer after complex stop
 */
export function generateRecapOffer(
  title: string,
  mainIdea: string,
  language: Language = "en"
): RecapOffer {
  const questions: FullLanguageRecord<string[]> = langRecord({
    en: [
      "Want a quick recap before we move on?",
      "Would you like me to summarize what we just saw?",
      "Before we continue, would a quick recap help?",
    ],
    es: [
      "¿Quieres un resumen rápido antes de continuar?",
      "¿Te gustaría que resuma lo que acabamos de ver?",
      "Antes de continuar, ¿te ayudaría un resumen rápido?",
    ],
    he: [
      "רוצה סיכום קצר לפני שנמשיך?",
      "תרצה שאסכם מה ראינו?",
      "לפני שנמשיך, סיכום קצר יעזור?",
    ],
  });

  const summaries: FullLanguageRecord<string[]> = langRecord({
    en: [
      `So to recap: ${mainIdea}`,
      `In summary: ${mainIdea}`,
      `The key point here is: ${mainIdea}`,
    ],
    es: [
      `Para resumir: ${mainIdea}`,
      `En resumen: ${mainIdea}`,
      `El punto clave aquí es: ${mainIdea}`,
    ],
    he: [
      `אז לסיכום: ${mainIdea}`,
      `בקצרה: ${mainIdea}`,
      `הנקודה העיקרית כאן היא: ${mainIdea}`,
    ],
  });

  return {
    question: questions[language][Math.floor(Math.random() * questions[language].length)],
    summary: summaries[language][Math.floor(Math.random() * summaries[language].length)],
  };
}

/**
 * Create simpler explanation
 */
export function createSimplerExplanation(
  originalText: string,
  language: Language = "en"
): string {
  // Break into sentences
  const sentences = originalText.match(/[^.!?]+[.!?]+/g) || [originalText];
  
  // Take first sentence (main idea)
  const mainIdea = sentences[0]?.trim() || originalText;
  
  // Simplify language
  const simplified = mainIdea
    .replace(/\b(technique|methodology|aesthetic|philosophical)\b/gi, language === "es" ? "enfoque" : "approach")
    .replace(/\b(movement|period|era)\b/gi, language === "es" ? "tiempo" : "time")
    .replace(/\b(significance|importance)\b/gi, language === "es" ? "importancia" : "importance");
  
  const intros: FullLanguageRecord<string> = langRecord({
    en: "In simple terms,",
    es: "En términos simples,",
    he: "במילים פשוטות,",
  });
  
  return `${intros[language]} ${simplified}`;
}

/**
 * Create deeper explanation
 */
export function createDeeperExplanation(
  originalText: string,
  title: string,
  artist?: string,
  language: Language = "en"
): string {
  const deeperContexts: FullLanguageRecord<string[]> = langRecord({
    en: [
      `Let's go deeper. ${originalText} This work is particularly significant because it represents a turning point in how artists approached their subject matter.`,
      `There's more to explore here. ${originalText} Art historians note that this piece demonstrates a shift in artistic philosophy that would influence generations of artists.`,
      `To understand this more deeply: ${originalText} The techniques and choices made here reflect broader cultural and artistic movements of the time.`,
    ],
    es: [
      `Vamos más profundo. ${originalText} Esta obra es particularmente significativa porque representa un punto de inflexión en cómo los artistas abordaron su tema.`,
      `Hay más que explorar aquí. ${originalText} Los historiadores del arte señalan que esta pieza demuestra un cambio en la filosofía artística que influiría en generaciones de artistas.`,
      `Para entender esto más profundamente: ${originalText} Las técnicas y elecciones hechas aquí reflejan movimientos culturales y artísticos más amplios de la época.`,
    ],
    he: [
      `בואו נלך עמוק יותר. ${originalText} יצירה זו משמעותית במיוחד כי היא מייצגת נקודת מפנה באופן שבו אמנים התקרבו לנושא שלהם.`,
      `יש עוד מה לחקור כאן. ${originalText} היסטוריוני האמנות מציינים שהיצירה הזו מדגימה שינוי בפילוסופיה האמנותית שישפיע על דורות של אמנים.`,
      `כדי להבין את זה יותר לעומק: ${originalText} הטכניקות והבחירות שנעשו כאן משקפות תנועות תרבותיות ואמנותיות רחבות יותר מהתקופה.`,
    ],
  });

  const options = deeperContexts[language];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Clean text for speech
 */
function cleanForSpeech(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.{2,}/g, ".")
    .replace(/\s+([.!?])/g, "$1");
}
