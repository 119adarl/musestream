/**
 * Content Closing — Tour closing generation and validation.
 * Extracted from tour-content-generator.ts (ARCH-04).
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";
import type { GeneratedContent } from "./content-types";

// ============================================================================
// TOUR CLOSING SYSTEM
// ============================================================================

/**
 * Tour closing structure - required elements for proper tour ending
 */
export interface TourClosing {
  /** Reflection on what was seen - the bigger picture */
  reflection: string;
  /** Connection to present-day life - why it matters now */
  presentDayConnection: string;
  /** Human thank-you - genuine appreciation */
  thankYou: string;
  /** Full closing script combining all elements */
  fullClosing: string;
}

/**
 * Generate a proper tour closing with all required elements
 * Every tour MUST end with reflection, present-day connection, and human thank-you
 */
export function generateTourClosing(language: Language): TourClosing {
  const reflection = generateTourReflection(language);
  const presentDayConnection = generatePresentDayConnection(language);
  const thankYou = generateHumanThankYou(language);
  
  // Combine into full closing with proper sentence boundaries
  const fullClosing = `${reflection} ${presentDayConnection} ${thankYou}`;
  
  return {
    reflection,
    presentDayConnection,
    thankYou,
    fullClosing,
  };
}

/**
 * Generate tour reflection - looking back on the journey
 */
function generateTourReflection(language: Language): string {
  const reflections: FullLanguageRecord<string[]> = langRecord({
    en: [
      "What we've really seen today isn't just objects in cases. It's people. People who lived, loved, struggled, and created. Every piece we stopped at carries someone's story.",
      "Looking back on our journey, I hope you see what I see: not a collection of artifacts, but a conversation across time. These aren't dead things. They're still speaking to us.",
      "Here's what I want you to take with you: we've walked through centuries, but the thread connecting all of this is human. The hopes, the fears, the desire to leave something behind—that never changes.",
      "Think about everything we've seen. The common thread? People trying to make sense of the world, to find beauty, to survive, to be remembered. That's what museums really hold.",
      "What we've experienced today isn't history—it's humanity. Every object was touched by someone who felt exactly what you feel: uncertainty about the future, longing for connection, hope that something of them would last.",
    ],
    es: [
      "Lo que realmente hemos visto hoy no son solo objetos en vitrinas. Son personas. Personas que vivieron, amaron, lucharon y crearon. Cada pieza que vimos lleva la historia de alguien.",
      "Mirando atrás en nuestro viaje, espero que veas lo que yo veo: no una colección de artefactos, sino una conversación a través del tiempo. Estas no son cosas muertas. Todavía nos hablan.",
      "Esto es lo que quiero que te lleves: hemos caminado a través de siglos, pero el hilo que conecta todo esto es humano. Las esperanzas, los miedos, el deseo de dejar algo atrás—eso nunca cambia.",
      "Piensa en todo lo que hemos visto. ¿El hilo común? Personas tratando de darle sentido al mundo, de encontrar belleza, de sobrevivir, de ser recordados.",
    ],
    he: [
      "מה שבאמת ראינו היום זה לא רק חפצים בתצוגות. אלה אנשים. אנשים שחיו, אהבו, נאבקו ויצרו. כל יצירה שעצרנו בה נושאת את הסיפור של מישהו.",
      "מביטים לאחור על המסע שלנו, אני מקווה שאתם רואים את מה שאני רואה: לא אוסף של ממצאים, אלא שיחה לאורך הזמן. אלה לא דברים מתים. הם עדיין מדברים אלינו.",
      "הנה מה שאני רוצה שתיקחו איתכם: הלכנו דרך מאות שנים, אבל החוט שמחבר את כל זה הוא אנושי. התקוות, הפחדים, הרצון להשאיר משהו מאחור—זה אף פעם לא משתנה.",
      "חשבו על כל מה שראינו. החוט המשותף? אנשים שמנסים להבין את העולם, למצוא יופי, לשרוד, להיזכר.",
    ],
  });
  
  const options = reflections[language] || reflections.en;
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate present-day connection - why it matters now
 */
function generatePresentDayConnection(language: Language): string {
  const connections: FullLanguageRecord<string[]> = langRecord({
    en: [
      "And here's the thing—this isn't ancient history trapped behind glass. The same desires live in you. The same questions keep us up at night. We're not so different from the people who made these things.",
      "Why does this matter today? Because you're part of the same story. The questions they asked, we're still asking. The beauty they sought, we still seek. Nothing about being human has really changed.",
      "This connects to your life more than you might think. Right now, someone is creating something hoping it will outlast them. Someone is struggling with the same doubts. Someone is loving with the same intensity. That's the unbroken thread.",
      "These stories aren't finished. They're continuing through you, through the choices you make, the things you create, the people you love. We're all part of the same human project.",
      "The world outside these walls is dealing with the same tensions we've seen today—power and resistance, beauty and function, the desire to be remembered and the fear of being forgotten. Nothing is truly past.",
    ],
    es: [
      "Y aquí está la cosa—esto no es historia antigua atrapada detrás del vidrio. Los mismos deseos viven en ti. Las mismas preguntas nos mantienen despiertos de noche. No somos tan diferentes de las personas que hicieron estas cosas.",
      "¿Por qué importa esto hoy? Porque eres parte de la misma historia. Las preguntas que hicieron, todavía las hacemos. La belleza que buscaron, todavía la buscamos.",
      "Esto se conecta con tu vida más de lo que podrías pensar. Ahora mismo, alguien está creando algo esperando que los sobreviva. Alguien está luchando con las mismas dudas.",
      "Estas historias no han terminado. Continúan a través de ti, a través de las decisiones que tomas, las cosas que creas, las personas que amas.",
    ],
    he: [
      "והנה העניין—זו לא היסטוריה עתיקה כלואה מאחורי זכוכית. אותם רצונות חיים בכם. אותן שאלות מעסיקות אותנו בלילה. אנחנו לא כל כך שונים מהאנשים שיצרו את הדברים האלה.",
      "למה זה חשוב היום? כי אתם חלק מאותו סיפור. השאלות ששאלו, אנחנו עדיין שואלים. היופי שחיפשו, אנחנו עדיין מחפשים.",
      "זה מתחבר לחיים שלכם יותר ממה שאתם חושבים. עכשיו ממש, מישהו יוצר משהו בתקווה שישרוד אותו. מישהו נאבק באותם ספקות.",
      "הסיפורים האלה לא נגמרו. הם ממשיכים דרככם, דרך הבחירות שאתם עושים, הדברים שאתם יוצרים, האנשים שאתם אוהבים.",
    ],
  });
  
  const options = connections[language] || connections.en;
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate human thank-you - genuine appreciation and invitation
 */
function generateHumanThankYou(language: Language): string {
  const thankYous: FullLanguageRecord<string[]> = langRecord({
    en: [
      "Thank you for walking through this with me. I genuinely enjoyed sharing these moments with you. Come back anytime—there's always more to discover, and I'd love to show you.",
      "I appreciate you taking this journey with me today. These objects deserve people who really look, and you did. Come back whenever you want—I'll be here.",
      "Thank you. Not just for your time, but for your attention. That's what these things need—someone to really see them. I hope you'll come back. There's so much more I'd love to share.",
      "This was a pleasure. Really. Thank you for being curious, for slowing down, for letting these stories in. The museum is different with you in it. Come back soon.",
      "Thank you for letting me be your guide today. I hope something we saw together stays with you. And whenever you want to see more, I'll be right here. Take care of yourself.",
    ],
    es: [
      "Gracias por caminar conmigo. Realmente disfruté compartir estos momentos contigo. Vuelve cuando quieras—siempre hay más por descubrir, y me encantaría mostrártelo.",
      "Agradezco que hayas hecho este viaje conmigo hoy. Estos objetos merecen personas que realmente miren, y tú lo hiciste. Vuelve cuando quieras—aquí estaré.",
      "Gracias. No solo por tu tiempo, sino por tu atención. Eso es lo que estas cosas necesitan—alguien que realmente las vea. Espero que vuelvas.",
      "Fue un placer. De verdad. Gracias por ser curioso, por tomarte tu tiempo, por dejar entrar estas historias. Vuelve pronto.",
    ],
    he: [
      "תודה שהלכתם איתי. אני באמת נהניתי לחלוק את הרגעים האלה איתכם. חזרו מתי שתרצו—תמיד יש עוד לגלות, ואשמח להראות לכם.",
      "אני מעריך שעשיתם את המסע הזה איתי היום. החפצים האלה ראויים לאנשים שבאמת מסתכלים, ואתם עשיתם את זה. חזרו מתי שתרצו—אני אהיה כאן.",
      "תודה. לא רק על הזמן שלכם, אלא על תשומת הלב. זה מה שהדברים האלה צריכים—מישהו שבאמת רואה אותם. אני מקווה שתחזרו.",
      "זה היה תענוג. באמת. תודה שהייתם סקרנים, שהאטתם, שנתתם לסיפורים האלה להיכנס. חזרו בקרוב.",
    ],
  });
  
  const options = thankYous[language] || thankYous.en;
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Validate that a tour closing is proper (not abrupt or logistical)
 */
export interface TourClosingValidationResult {
  isValid: boolean;
  violations: string[];
  warnings: string[];
}

export function validateTourClosing(closing: string, language: Language): TourClosingValidationResult {
  const violations: string[] = [];
  const warnings: string[] = [];
  
  const lowerClosing = closing.toLowerCase();
  
  // Check for forbidden abrupt endings
  const abruptPatterns = [
    /that's (all|it|the end)/i,
    /end of (the )?tour/i,
    /tour (is )?(over|complete|finished)/i,
    /no more stops/i,
    /last stop/i,
    /we're done/i,
  ];
  
  for (const pattern of abruptPatterns) {
    if (pattern.test(lowerClosing)) {
      violations.push(
        "CLOSING VIOLATION: Tour ends abruptly. " +
        "Tours must end with reflection, present-day connection, and human thank-you."
      );
      break;
    }
  }
  
  // Check for forbidden logistical endings
  const logisticalPatterns = [
    /exit (is )?(to |on )/i,
    /gift shop/i,
    /restroom/i,
    /bathroom/i,
    /cafe/i,
    /coat check/i,
    /please (return|leave)/i,
    /hours (are|of operation)/i,
    /closing (time|soon)/i,
  ];
  
  for (const pattern of logisticalPatterns) {
    if (pattern.test(lowerClosing)) {
      violations.push(
        "CLOSING VIOLATION: Tour ends with logistics. " +
        "Tours must end with human connection, not directions or facility information."
      );
      break;
    }
  }
  
  // Check for required elements
  const hasReflection = /\b(we've seen|looking back|journey|together|thread|connect|story|stories)\b/i.test(lowerClosing);
  const hasPresentDay = /\b(today|now|your life|still|same|you|we're|modern|current)\b/i.test(lowerClosing);
  const hasThankYou = /\b(thank|appreciate|grateful|pleasure|enjoyed)\b/i.test(lowerClosing);
  
  if (!hasReflection) {
    warnings.push(
      "CLOSING WARNING: Missing reflection on the journey. " +
      "Consider adding 'What we've really seen today...'"
    );
  }
  
  if (!hasPresentDay) {
    warnings.push(
      "CLOSING WARNING: Missing present-day connection. " +
      "Consider connecting the tour to the visitor's life today."
    );
  }
  
  if (!hasThankYou) {
    violations.push(
      "CLOSING VIOLATION: Missing human thank-you. " +
      "Tours must end with genuine appreciation for the visitor."
    );
  }
  
  // Check for minimum length (proper closings take time)
  const wordCount = closing.split(/\s+/).filter(w => w.length > 0).length;
  if (wordCount < 30) {
    warnings.push(
      "CLOSING WARNING: Closing is very short. " +
      "A proper closing with reflection, connection, and thank-you should be more substantial."
    );
  }
  
  return {
    isValid: violations.length === 0,
    violations,
    warnings,
  };
}

/**
 * Apply proper closing to the last stop of a tour
 * Ensures the tour doesn't end abruptly
 */
export function applyTourClosing(
  content: GeneratedContent,
  language: Language
): GeneratedContent {
  const closing = generateTourClosing(language);
  
  const adjusted = { ...content };
  
  // Replace the question prompt with the full closing
  adjusted.questionPrompt = closing.fullClosing;
  
  // Append the full closing to the script
  if (adjusted.fullScript) {
    adjusted.fullScript = `${adjusted.fullScript.trimEnd()} ${closing.fullClosing}`;
  }
  
  return adjusted;
}

