/**
 * Curatorial Intent Storytelling & Revisit Hooks
 * Split from tour-scriptwriter.ts lines 4327-4573.
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../i18n/languages";
import type { PlannedTour, PlannedStop, TourModeConfig } from "../tour-planner";
import { enrichSSML, wrapSSML, measured } from "./ssml";

/**
 * Curatorial perspective phrases.
 * (Restored from the pre-split tour-scriptwriter.ts; languages without an
 * entry inherit English via langRecord.)
 */
const CURATORIAL_PERSPECTIVE_TEMPLATES: FullLanguageRecord<{
  whyHere: string[];
  whyTogether: string[];
}> = langRecord({
  en: {
    whyHere: [
      "There's a reason this is in this part of the collection. It marks a turning point — a moment where the conversation changes direction.",
      "Nothing in a museum is accidental. Every placement is a curatorial argument about what matters and why.",
      "The curators chose to put this here for a reason. Think about what you just saw, and what comes next. That sequence is intentional.",
    ],
    whyTogether: [
      "The works in this room were chosen as a group. Alone, each is beautiful. Together, they tell a bigger story.",
      "These pieces are in conversation — one asks a question, the other answers it. That's curatorial thinking.",
      "The curators wanted you to see these together. The distance between them — in time, in style, in ambition — is the point.",
    ],
  },
  es: {
    whyHere: [
      "Hay una razón por la que esto está en esta parte de la colección. Marca un punto de inflexión — un momento donde la conversación cambia.",
      "Nada en un museo es accidental. Cada ubicación es un argumento curatorial.",
      "Los curadores eligieron poner esto aquí por una razón. Piensa en lo que acabas de ver y lo que viene. Esa secuencia es intencional.",
    ],
    whyTogether: [
      "Las obras en esta sala fueron elegidas como grupo. Solas, cada una es bella. Juntas, cuentan una historia más grande.",
      "Estas piezas están en conversación — una pregunta, la otra responde. Eso es pensamiento curatorial.",
      "Los curadores querían que vieras estas juntas. La distancia entre ellas — en tiempo, en estilo — es el punto.",
    ],
  },
  he: {
    whyHere: [
      "יש סיבה שזה בחלק הזה של האוסף. זו נקודת מפנה — רגע שבו השיחה משנה כיוון.",
      "שום דבר במוזיאון לא מקרי. כל מיקום הוא טיעון אוצרותי על מה חשוב ולמה.",
      "האוצרים בחרו לשים את זה כאן מסיבה. תחשוב על מה שראית קודם ומה בא אחר כך. הרצף הזה מכוון.",
    ],
    whyTogether: [
      "היצירות בחדר הזה נבחרו כקבוצה. לבד, כל אחת יפה. ביחד, הן מספרות סיפור גדול יותר.",
      "היצירות האלה בשיחה — אחת שואלת שאלה, השנייה עונה. זו חשיבה אוצרותית.",
      "האוצרים רצו שתראה את אלה ביחד. המרחק ביניהן — בזמן, בסגנון — זו הנקודה.",
    ],
  },
});

export function selectCuratorialPerspectiveStops(
  stops: PlannedStop[],
): number[] {
  if (stops.length < 3) return [0];

  // Score each stop for curatorial perspective suitability
  const scored = stops.map((s, i) => {
    let score = 0;
    // Prefer stops with existing curator insight (extends naturally)
    if (s.curatorInsight) score += 3;
    // Prefer rising and climax phases
    if (s.phase === "rising") score += 2;
    if (s.phase === "climax") score += 1;
    // Prefer mid-tour stops
    const progress = i / stops.length;
    if (progress > 0.2 && progress < 0.8) score += 2;
    // Avoid first and last
    if (i === 0 || i === stops.length - 1) score -= 5;
    return { index: i, score };
  });

  // Sort by score, pick top 1–2
  scored.sort((a, b) => b.score - a.score);
  const count = stops.length >= 6 ? 2 : 1;
  return scored.slice(0, count).map(s => s.index).sort((a, b) => a - b);
}

/**
 * Generate a curatorial perspective snippet for a stop.
 */
export function generateCuratorialPerspective(
  language: Language,
): string {
  const templates = CURATORIAL_PERSPECTIVE_TEMPLATES[language]
    || CURATORIAL_PERSPECTIVE_TEMPLATES.en;

  // Randomly choose between "why here" and "why together"
  const pool = Math.random() > 0.4 ? templates.whyHere : templates.whyTogether;
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// REVISIT HOOKS
// =============================================================================
//
// The guide occasionally references:
//   - Areas the tour didn't cover
//   - Future visits ("Next time you come…")
//   - Alternate tour paths ("There's a whole other story here…")
//
// RULES:
//   - NEVER framed as upsell ("Upgrade to see…")
//   - Always genuine curiosity or invitation
//   - Max 2 per tour — scarcity preserves impact
//   - Placed in walking commentary or closing, not mid-stop
// =============================================================================

/**
 * Revisit hook types
 */
type RevisitHookKind = "uncovered-area" | "future-visit" | "alternate-path";

/**
 * Pool of revisit hook phrases, keyed by kind and language.
 * Placeholders: {area}, {museum}, {theme}
 */
const REVISIT_HOOKS: Record<RevisitHookKind, FullLanguageRecord<string[]>> = langRecordMap({
  "uncovered-area": {
    en: [
      "We didn't make it to {area} today. There's a whole conversation waiting there.",
      "Just around the corner is {area} — we'll save that for another day.",
      "There's a room we passed that I wish we had time for. {area} has its own story.",
      "If you find yourself wandering after this, {area} is worth a look.",
    ],
    es: [
      "No llegamos a {area} hoy. Hay toda una conversación esperando allí.",
      "A la vuelta de la esquina está {area} — lo guardaremos para otro día.",
      "Hay una sala que pasamos y me hubiera gustado tener tiempo. {area} tiene su propia historia.",
    ],
    he: [
      "לא הספקנו להגיע ל{area} היום. יש שם שיחה שלמה שמחכה.",
      "ממש מעבר לפינה יש את {area} — נשמור את זה ליום אחר.",
      "יש חדר שעברנו לידו שהייתי רוצה שהיה לנו זמן בשבילו. ל{area} יש סיפור משלו.",
    ],
  },
  "future-visit": {
    en: [
      "Next time you come, start from the other end. The whole place reads differently.",
      "Come back on a weekday morning. The light is different. So is the silence.",
      "Next time, pick just one room and sit with it. That's a whole different experience.",
      "When you return, bring someone. Seeing art with another person changes everything.",
    ],
    es: [
      "La próxima vez que vengas, empieza desde el otro extremo. Todo el lugar se lee diferente.",
      "Vuelve un día entre semana por la mañana. La luz es diferente. También el silencio.",
      "La próxima vez, elige solo una sala y quédate. Es una experiencia completamente diferente.",
    ],
    he: [
      "בפעם הבאה שתבוא, תתחיל מהצד השני. כל המקום נקרא אחרת.",
      "תחזור בבוקר של יום חול. האור שונה. גם השקט.",
      "בפעם הבאה, תבחר חדר אחד ותישב איתו. זו חוויה שונה לגמרי.",
    ],
  },
  "alternate-path": {
    en: [
      "There's another story in these walls — one about {theme}. Maybe next time.",
      "We followed one thread today. There are others. The {theme} path is a good one.",
      "Everything we saw has another angle. A tour about {theme} would show a completely different museum.",
    ],
    es: [
      "Hay otra historia en estas paredes — una sobre {theme}. Quizás la próxima vez.",
      "Seguimos un hilo hoy. Hay otros. El camino de {theme} es bueno.",
    ],
    he: [
      "יש סיפור אחר בקירות האלה — אחד על {theme}. אולי בפעם הבאה.",
      "עקבנו אחרי חוט אחד היום. יש אחרים. המסלול של {theme} הוא טוב.",
    ],
  },
});

/**
 * Generate revisit hooks for a tour.
 * Returns 1–2 hooks chosen from the available context.
 */
export function generateRevisitHooks(
  tour: PlannedTour,
  language: Language,
): { kind: RevisitHookKind; text: string }[] {
  const hooks: { kind: RevisitHookKind; text: string }[] = [];
  const museumName = tour.museum?.name || "this museum";

  // 1. Uncovered area hook — reference the REST of the museum generically
  // (we don't know actual gallery names, so we never fabricate them)
  const uncoveredPool = REVISIT_HOOKS["uncovered-area"][language]
    || REVISIT_HOOKS["uncovered-area"].en;
  // Use "the rest of {museum}" or "what we didn't see today" — never a specific wing name
  const areaName = language === "he"
    ? `מה שלא הספקנו היום ב${museumName}`
    : language === "es"
    ? `lo que no vimos hoy en ${museumName}`
    : `what we didn't get to today at ${museumName}`;
  hooks.push({
    kind: "uncovered-area",
    text: uncoveredPool[Math.floor(Math.random() * uncoveredPool.length)]
      .replace(/\{area\}/g, areaName)
      .replace(/\{museum\}/g, museumName),
  });

  // 2. Future visit or alternate path (pick one)
  // Use the tour's own theme to derive an "alternate" — never fabricate themes
  const tourTheme = tour.theme?.name || "";
  const useAlternatePath = tourTheme && Math.random() > 0.5;
  if (useAlternatePath) {
    const altPool = REVISIT_HOOKS["alternate-path"][language]
      || REVISIT_HOOKS["alternate-path"].en;
    // The "alternate theme" is simply "a different angle on the same collection"
    const altTheme = language === "he"
      ? "הזווית ההפוכה"
      : language === "es"
      ? "el ángulo opuesto"
      : "the opposite angle";
    hooks.push({
      kind: "alternate-path",
      text: altPool[Math.floor(Math.random() * altPool.length)]
        .replace(/\{theme\}/g, altTheme)
        .replace(/\{museum\}/g, museumName),
    });
  } else {
    const futPool = REVISIT_HOOKS["future-visit"][language]
      || REVISIT_HOOKS["future-visit"].en;
    hooks.push({
      kind: "future-visit",
      text: futPool[Math.floor(Math.random() * futPool.length)]
        .replace(/\{museum\}/g, museumName),
    });
  }

  return hooks;
}

