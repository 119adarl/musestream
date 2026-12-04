/**
 * =============================================================================
 * FIRST-TIMER EXPERIENCE ENGINE
 * =============================================================================
 *
 * For the family of 4 who has never been to an art museum. This engine:
 *
 *   1. WELCOME SCRIPT — 60-second spoken audio that explains how museums work
 *      ("You can go at your own pace, there's no wrong way to look at art")
 *
 *   2. CONTEXTUAL TIPS — Pop up naturally mid-tour based on what's being seen
 *      ("This painting is 400 years old — the museum controls lighting to protect it")
 *
 *   3. VOCABULARY HELPER — Detects jargon in narration and provides inline
 *      definitions ("'medium' = what the artwork is made of")
 *
 *   4. EXPECTATIONS SETTER — "Here's what to expect in the next hour"
 *
 * All content is guide-voiced, warm, and non-preachy. The family should feel
 * welcomed, not lectured.
 *
 * =============================================================================
 */

import type { Language } from "./i18n/languages";
import type { VisitPlanStop } from "@/types/tour";
import {
  JARGON_REPLACEMENTS,
  MUSEUM_ETIQUETTE,
  REASSURANCE_MESSAGES,
  ENCOURAGEMENT_MESSAGES,
  type FirstTimerConfig,
} from "./first-timer";

// =============================================================================
// 1. WELCOME SCRIPT — 60-second spoken audio
// =============================================================================

export interface WelcomeScript {
  /** The full spoken text (~150 words = ~60 seconds) */
  spokenText: string;
  /** Sections for UI display */
  sections: WelcomeSection[];
  /** Museum name */
  museumName: string;
  /** Estimated spoken duration in seconds */
  estimatedDurationSec: number;
  /** Language */
  language: Language;
}

export interface WelcomeSection {
  /** Section ID */
  id: string;
  /** Section title for UI */
  title: string;
  /** Section spoken text */
  text: string;
  /** Icon hint for UI */
  icon: "wave" | "clock" | "compass" | "heart" | "star";
}

/**
 * Build a 60-second welcome script for first-timers.
 * Covers: what a museum is, what to expect, etiquette (friendly), and reassurance.
 */
export function buildWelcomeScript(
  museumName: string,
  estimatedTourMin: number,
  stopCount: number,
  language: Language,
): WelcomeScript {
  const sections = buildWelcomeSections(museumName, estimatedTourMin, stopCount, language);
  const spokenText = sections.map(s => s.text).join("  ...  ");
  const wordCount = spokenText.split(/\s+/).length;

  return {
    spokenText,
    sections,
    museumName,
    estimatedDurationSec: Math.round(wordCount / 2.5), // ~2.5 words/sec for calm pace
    language,
  };
}

function buildWelcomeSections(
  museum: string,
  durationMin: number,
  stops: number,
  lang: Language,
): WelcomeSection[] {
  if (lang === "es") return buildWelcomeSectionsES(museum, durationMin, stops);
  if (lang === "he") return buildWelcomeSectionsHE(museum, durationMin, stops);
  return buildWelcomeSectionsEN(museum, durationMin, stops);
}

function buildWelcomeSectionsEN(museum: string, min: number, stops: number): WelcomeSection[] {
  return [
    {
      id: "welcome",
      title: "Welcome",
      icon: "wave",
      text: `Hey there — welcome to ${museum}. I'm your guide, and I'm really glad you're here. Whether this is your first time in a museum or you're just looking for a relaxed experience, you're in the right place.`,
    },
    {
      id: "expectations",
      title: "What to expect",
      icon: "clock",
      text: `Here's how this works: I've picked ${stops} stops for us. A "stop" is just a painting, sculpture, or object I want to show you — we'll walk up to it, I'll tell you a short story about it, and then we'll move on to the next one. Between stops, I'll tell you where to walk. The whole thing takes about ${min} minutes, but there's no timer. If you want to skip one or linger somewhere, just do it.`,
    },
    {
      id: "how-museums-work",
      title: "How museums work",
      icon: "compass",
      text: `Quick thing about museums: there's no right order to see things, and there's definitely no wrong way to look at art. If something catches your eye that's not on our route, stop and look. If something doesn't interest you, that's fine too — we'll move on. The only real rules are: don't touch the art, keep your voice soft, and no flash photography. That's it.`,
    },
    {
      id: "reassurance",
      title: "You belong here",
      icon: "heart",
      text: `And one more thing — you don't need to know anything about art to enjoy this. I won't quiz you. I won't use fancy words without explaining them. If I say something confusing, just ask. Museums are for everyone, including people who've never been to one before. Especially them, actually.`,
    },
    {
      id: "lets-go",
      title: "Let's begin",
      icon: "star",
      text: `Alright — put your headphones in, silence your phone, and let's go see some amazing things together. Ready?`,
    },
  ];
}

function buildWelcomeSectionsES(museum: string, min: number, stops: number): WelcomeSection[] {
  return [
    {
      id: "welcome",
      title: "Bienvenida",
      icon: "wave",
      text: `¡Hola! Bienvenidos a ${museum}. Soy tu guía, y estoy muy contento de que estén aquí. Ya sea su primera vez en un museo o simplemente buscan una experiencia relajada, están en el lugar correcto.`,
    },
    {
      id: "expectations",
      title: "Qué esperar",
      icon: "clock",
      text: `Así funciona: he elegido ${stops} paradas para nosotros. Una "parada" es simplemente una pintura, escultura u objeto que quiero mostrarles — nos acercaremos, les contaré una historia corta, y luego seguiremos a la siguiente. Entre paradas, les diré por dónde caminar. Todo toma unos ${min} minutos, pero no hay cronómetro. Si quieren saltarse algo o quedarse más tiempo, háganlo.`,
    },
    {
      id: "how-museums-work",
      title: "Cómo funcionan los museos",
      icon: "compass",
      text: `Algo rápido sobre los museos: no hay un orden correcto para ver las cosas, y definitivamente no hay una forma incorrecta de mirar el arte. Si algo les llama la atención fuera de nuestra ruta, deténganse a mirar. Las únicas reglas: no tocar el arte, hablar en voz baja, y sin flash. Eso es todo.`,
    },
    {
      id: "reassurance",
      title: "Ustedes pertenecen aquí",
      icon: "heart",
      text: `Y una cosa más — no necesitan saber nada de arte para disfrutar esto. No les haré un examen. No usaré palabras rebuscadas sin explicarlas. Los museos son para todos, incluyendo personas que nunca han visitado uno. Especialmente ellos, de hecho.`,
    },
    {
      id: "lets-go",
      title: "Comencemos",
      icon: "star",
      text: `Muy bien — pónganse los audífonos, silencien su teléfono, y vamos a ver cosas increíbles juntos. ¿Listos?`,
    },
  ];
}

function buildWelcomeSectionsHE(museum: string, min: number, stops: number): WelcomeSection[] {
  return [
    {
      id: "welcome",
      title: "ברוכים הבאים",
      icon: "wave",
      text: `היי — ברוכים הבאים ל${museum}. אני המדריך שלכם, ואני ממש שמח שאתם כאן. בין אם זו הפעם הראשונה שלכם במוזיאון או שאתם פשוט מחפשים חוויה רגועה, אתם במקום הנכון.`,
    },
    {
      id: "expectations",
      title: "מה לצפות",
      icon: "clock",
      text: `ככה זה עובד: בחרתי ${stops} תחנות בשבילנו. "תחנה" היא פשוט ציור, פסל או חפץ שאני רוצה להראות לכם — ניגש אליו, אספר לכם סיפור קצר, ונמשיך לבא. בין תחנות, אגיד לכם לאן ללכת. הכל לוקח בערך ${min} דקות, אבל אין טיימר. אם רוצים לדלג או להישאר יותר, פשוט תעשו את זה.`,
    },
    {
      id: "how-museums-work",
      title: "איך מוזיאונים עובדים",
      icon: "compass",
      text: `דבר מהיר על מוזיאונים: אין סדר נכון לראות דברים, ובהחלט אין דרך לא נכונה להסתכל על אמנות. אם משהו תופס את העין שלכם מחוץ למסלול, עצרו והסתכלו. הכללים היחידים: אל תיגעו באמנות, דברו בשקט, ובלי פלאש. זה הכל.`,
    },
    {
      id: "reassurance",
      title: "אתם שייכים כאן",
      icon: "heart",
      text: `ועוד דבר — אתם לא צריכים לדעת כלום על אמנות כדי ליהנות מזה. לא אעשה לכם מבחן. לא אשתמש במילים מפוצצות בלי להסביר. מוזיאונים הם לכולם, כולל אנשים שמעולם לא ביקרו באחד. במיוחד הם, בעצם.`,
    },
    {
      id: "lets-go",
      title: "בואו נתחיל",
      icon: "star",
      text: `טוב — שימו אוזניות, השתיקו את הטלפון, ובואו נראה דברים מדהימים ביחד. מוכנים?`,
    },
  ];
}

// =============================================================================
// 2. CONTEXTUAL TIPS — Pop up naturally based on what's being seen
// =============================================================================

export interface ContextualTip {
  /** Unique ID */
  id: string;
  /** The spoken/displayed tip text — warm, guide-voiced */
  text: string;
  /** When this tip should trigger */
  trigger: TipTrigger;
  /** Icon hint for UI */
  icon: "lightbulb" | "shield" | "clock" | "eye" | "hand" | "camera" | "volume";
  /** Has this tip been shown already this session? */
  shown?: boolean;
  /** Priority (lower = shown first) */
  priority: number;
}

export type TipTrigger =
  | { type: "stop_index"; index: number }     // Show at specific stop
  | { type: "keyword"; keyword: string }       // Show when narration contains keyword
  | { type: "medium"; medium: string }         // Show when artwork medium matches
  | { type: "age"; olderThanYears: number }    // Show for very old artworks
  | { type: "first_stop" }                     // Show at the very first stop
  | { type: "mid_tour" }                       // Show halfway through
  | { type: "famous_artwork" };                // Show at a famous/iconic piece

/**
 * Build the full set of contextual tips for a first-timer tour.
 */
export function buildContextualTips(language: Language): ContextualTip[] {
  if (language === "es") return buildTipsES();
  if (language === "he") return buildTipsHE();
  return buildTipsEN();
}

function buildTipsEN(): ContextualTip[] {
  return [
    {
      id: "tip-first-stop",
      text: "Take your time here. There's no rush, and you can always come back to anything that catches your eye.",
      trigger: { type: "first_stop" },
      icon: "lightbulb",
      priority: 1,
    },
    {
      id: "tip-lighting",
      text: "Notice how dim the lighting is? Museums carefully control light to protect artwork — some paintings are hundreds of years old, and light slowly damages them.",
      trigger: { type: "age", olderThanYears: 200 },
      icon: "shield",
      priority: 3,
    },
    {
      id: "tip-oil-painting",
      text: "This is an oil painting — the artist mixed pigments with oil, usually linseed. It dries slowly, which lets them blend colors beautifully. If you look closely, you can sometimes see individual brushstrokes.",
      trigger: { type: "medium", medium: "oil" },
      icon: "eye",
      priority: 4,
    },
    {
      id: "tip-sculpture",
      text: "Sculptures are meant to be seen from multiple angles. Walk around it slowly — you'll notice different things from each side.",
      trigger: { type: "medium", medium: "marble" },
      icon: "eye",
      priority: 4,
    },
    {
      id: "tip-no-touch",
      text: "A quick reminder — even though it's tempting, please don't touch the art. The oils from our hands can damage surfaces over time, even bronze.",
      trigger: { type: "stop_index", index: 2 },
      icon: "hand",
      priority: 5,
    },
    {
      id: "tip-famous",
      text: "This is one of the museum's most famous pieces. It might be crowded here — take a breath, find a spot, and give it a real look. Don't just glance and move on.",
      trigger: { type: "famous_artwork" },
      icon: "eye",
      priority: 2,
    },
    {
      id: "tip-mid-tour",
      text: "We're about halfway through. How are you doing? If you need a break, most museums have benches in the galleries. Sitting and looking is totally valid.",
      trigger: { type: "mid_tour" },
      icon: "lightbulb",
      priority: 3,
    },
    {
      id: "tip-photography",
      text: "Most museums allow photos without flash. If you see a 'no photography' sign, it usually means a temporary exhibition with special rules.",
      trigger: { type: "keyword", keyword: "photograph" },
      icon: "camera",
      priority: 6,
    },
    {
      id: "tip-frame",
      text: "Here's a museum secret: the frames are often artworks themselves. Some are centuries old and were commissioned specifically for the painting.",
      trigger: { type: "keyword", keyword: "frame" },
      icon: "lightbulb",
      priority: 7,
    },
    {
      id: "tip-gallery-size",
      text: "Some galleries feel overwhelming — so many things to look at! Here's a trick: pick 2-3 things that grab you and really look at those. You're not supposed to see everything.",
      trigger: { type: "stop_index", index: 1 },
      icon: "lightbulb",
      priority: 2,
    },
  ];
}

function buildTipsES(): ContextualTip[] {
  return [
    {
      id: "tip-first-stop",
      text: "Tómense su tiempo aquí. No hay prisa, y siempre pueden volver a lo que les llame la atención.",
      trigger: { type: "first_stop" },
      icon: "lightbulb",
      priority: 1,
    },
    {
      id: "tip-lighting",
      text: "¿Notan lo tenue que es la iluminación? Los museos controlan la luz cuidadosamente para proteger las obras — algunas tienen cientos de años, y la luz las daña lentamente.",
      trigger: { type: "age", olderThanYears: 200 },
      icon: "shield",
      priority: 3,
    },
    {
      id: "tip-oil-painting",
      text: "Esta es una pintura al óleo — el artista mezcló pigmentos con aceite. Se seca lentamente, lo que permite mezclar colores bellamente. Si miran de cerca, a veces pueden ver las pinceladas.",
      trigger: { type: "medium", medium: "oil" },
      icon: "eye",
      priority: 4,
    },
    {
      id: "tip-no-touch",
      text: "Un recordatorio rápido — aunque sea tentador, por favor no toquen el arte. Los aceites de nuestras manos pueden dañar las superficies con el tiempo.",
      trigger: { type: "stop_index", index: 2 },
      icon: "hand",
      priority: 5,
    },
    {
      id: "tip-famous",
      text: "Esta es una de las piezas más famosas del museo. Puede haber mucha gente — respiren, encuentren un lugar, y denle una mirada de verdad.",
      trigger: { type: "famous_artwork" },
      icon: "eye",
      priority: 2,
    },
    {
      id: "tip-mid-tour",
      text: "Vamos por la mitad. ¿Cómo van? Si necesitan un descanso, la mayoría de los museos tienen bancos. Sentarse y mirar es totalmente válido.",
      trigger: { type: "mid_tour" },
      icon: "lightbulb",
      priority: 3,
    },
    {
      id: "tip-gallery-size",
      text: "Algunas galerías pueden ser abrumadoras. Un truco: elijan 2-3 cosas que les atraigan y miren esas de verdad. No se supone que vean todo.",
      trigger: { type: "stop_index", index: 1 },
      icon: "lightbulb",
      priority: 2,
    },
  ];
}

function buildTipsHE(): ContextualTip[] {
  return [
    {
      id: "tip-first-stop",
      text: "קחו את הזמן כאן. אין לחץ, ותמיד אפשר לחזור למה שתופס את העין.",
      trigger: { type: "first_stop" },
      icon: "lightbulb",
      priority: 1,
    },
    {
      id: "tip-lighting",
      text: "שמים לב כמה התאורה עמומה? מוזיאונים שולטים בתאורה בקפידה כדי להגן על יצירות — חלקן בנות מאות שנים, ואור פוגע בהן לאט.",
      trigger: { type: "age", olderThanYears: 200 },
      icon: "shield",
      priority: 3,
    },
    {
      id: "tip-oil-painting",
      text: "זהו ציור שמן — האמן ערבב פיגמנטים עם שמן. זה מתייבש לאט, מה שמאפשר מיזוג צבעים יפהפה. אם מסתכלים מקרוב, לפעמים רואים את משיכות המכחול.",
      trigger: { type: "medium", medium: "oil" },
      icon: "eye",
      priority: 4,
    },
    {
      id: "tip-no-touch",
      text: "תזכורת מהירה — אפילו שזה מפתה, בבקשה אל תיגעו באמנות. השמנים מהידיים שלנו יכולים לפגוע במשטחים עם הזמן.",
      trigger: { type: "stop_index", index: 2 },
      icon: "hand",
      priority: 5,
    },
    {
      id: "tip-famous",
      text: "זו אחת היצירות הכי מפורסמות של המוזיאון. ייתכן שיהיה פה עמוס — קחו נשימה, מצאו מקום, ותנו לזה מבט אמיתי.",
      trigger: { type: "famous_artwork" },
      icon: "eye",
      priority: 2,
    },
    {
      id: "tip-mid-tour",
      text: "אנחנו בערך באמצע. מה שלומכם? אם צריכים הפסקה, ברוב המוזיאונים יש ספסלים. לשבת ולהסתכל זה לגמרי לגיטימי.",
      trigger: { type: "mid_tour" },
      icon: "lightbulb",
      priority: 3,
    },
    {
      id: "tip-gallery-size",
      text: "חלק מהגלריות יכולות להרגיש מציפות. טריק: בחרו 2-3 דברים שמושכים אתכם והסתכלו עליהם באמת. לא אמורים לראות הכל.",
      trigger: { type: "stop_index", index: 1 },
      icon: "lightbulb",
      priority: 2,
    },
  ];
}

/** `isFamous` is set by some tour sources but is not part of the VisitPlan types. */
function isFlaggedFamous(value: object | undefined): boolean {
  return !!value && "isFamous" in value && !!value.isFamous;
}

/**
 * Determine which contextual tip to show at a given stop.
 * Returns the highest-priority unshown tip that matches, or null.
 */
export function selectContextualTip(
  tips: ContextualTip[],
  stop: VisitPlanStop,
  stopIndex: number,
  totalStops: number,
  shownTipIds: Set<string>,
): ContextualTip | null {
  const candidates: ContextualTip[] = [];

  for (const tip of tips) {
    if (shownTipIds.has(tip.id)) continue;

    const t = tip.trigger;
    let matches = false;

    switch (t.type) {
      case "first_stop":
        matches = stopIndex === 0;
        break;
      case "stop_index":
        matches = stopIndex === t.index;
        break;
      case "mid_tour":
        matches = stopIndex === Math.floor(totalStops / 2);
        break;
      case "famous_artwork":
        matches = isFlaggedFamous(stop.narrative) || isFlaggedFamous(stop);
        break;
      case "keyword": {
        const narration = (stop.narrative?.spokenNarration || stop.shortSpokenText || "").toLowerCase();
        matches = narration.includes(t.keyword.toLowerCase());
        break;
      }
      case "medium": {
        const sectionHint = (stop.sectionHint || "").toLowerCase();
        const narration = (stop.narrative?.spokenNarration || stop.shortSpokenText || "").toLowerCase();
        matches = sectionHint.includes(t.medium) || narration.includes(t.medium);
        break;
      }
      case "age": {
        const narration = (stop.narrative?.spokenNarration || stop.shortSpokenText || "").toLowerCase();
        const dateMatch = narration.match(/\b(\d{4})\b/);
        if (dateMatch) {
          const year = parseInt(dateMatch[1], 10);
          if (year > 1000 && year < 2000) {
            const age = new Date().getFullYear() - year;
            matches = age >= t.olderThanYears;
          }
        }
        break;
      }
    }

    if (matches) candidates.push(tip);
  }

  if (candidates.length === 0) return null;

  // Return highest priority (lowest number)
  candidates.sort((a, b) => a.priority - b.priority);
  return candidates[0];
}

// =============================================================================
// 3. VOCABULARY HELPER — Detect jargon in narration, provide definitions
// =============================================================================

export interface VocabularyTerm {
  /** The jargon word */
  term: string;
  /** Simple, friendly definition */
  definition: string;
  /** Position in the narration text (char index) */
  position: number;
}

/**
 * Scan narration text for jargon terms and return inline definitions.
 */
export function detectVocabularyTerms(
  narrationText: string,
  language: Language,
): VocabularyTerm[] {
  const replacements = JARGON_REPLACEMENTS[language] || {};
  const terms: VocabularyTerm[] = [];
  const lowerText = narrationText.toLowerCase();

  for (const [jargon, definition] of Object.entries(replacements)) {
    const lowerJargon = jargon.toLowerCase();
    const idx = lowerText.indexOf(lowerJargon);
    if (idx >= 0) {
      terms.push({
        term: jargon,
        definition,
        position: idx,
      });
    }
  }

  // Sort by position in text
  terms.sort((a, b) => a.position - b.position);
  return terms;
}

// =============================================================================
// 4. EXPECTATIONS CARD — "Here's what to expect in the next hour"
// =============================================================================

export interface ExpectationsCard {
  /** Duration estimate */
  durationText: string;
  /** Number of stops */
  stopsText: string;
  /** Walking distance estimate */
  walkingText: string;
  /** What to bring */
  bringText: string;
  /** Restroom/break reminder */
  breakText: string;
}

/**
 * Build the "expectations" card shown before the tour starts.
 */
export function buildExpectationsCard(
  estimatedMin: number,
  stopCount: number,
  language: Language,
): ExpectationsCard {
  if (language === "es") return buildExpectationsES(estimatedMin, stopCount);
  if (language === "he") return buildExpectationsHE(estimatedMin, stopCount);
  return buildExpectationsEN(estimatedMin, stopCount);
}

function buildExpectationsEN(min: number, stops: number): ExpectationsCard {
  return {
    durationText: `About ${min} minutes — but there's no timer. Go at your own pace.`,
    stopsText: `${stops} stops — each one has a short story you'll hear through your headphones.`,
    walkingText: `We'll walk through several galleries. Comfortable shoes help!`,
    bringText: `Headphones are key — this is an audio experience. One earbud works too.`,
    breakText: `Need a break? Sit on any bench you see. The tour will wait for you.`,
  };
}

function buildExpectationsES(min: number, stops: number): ExpectationsCard {
  return {
    durationText: `Unos ${min} minutos — pero no hay cronómetro. Ve a tu ritmo.`,
    stopsText: `${stops} paradas — cada una tiene una historia corta que escucharás por los audífonos.`,
    walkingText: `Caminaremos por varias galerías. ¡Zapatos cómodos ayudan!`,
    bringText: `Los audífonos son clave — es una experiencia de audio. Un solo auricular también funciona.`,
    breakText: `¿Necesitas un descanso? Siéntate en cualquier banco. El tour te esperará.`,
  };
}

function buildExpectationsHE(min: number, stops: number): ExpectationsCard {
  return {
    durationText: `בערך ${min} דקות — אבל אין טיימר. תתקדמו בקצב שלכם.`,
    stopsText: `${stops} תחנות — לכל אחת סיפור קצר שתשמעו דרך האוזניות.`,
    walkingText: `נלך דרך כמה גלריות. נעליים נוחות עוזרות!`,
    bringText: `אוזניות הן המפתח — זו חוויה שמיעתית. גם אוזנייה אחת מספיקה.`,
    breakText: `צריכים הפסקה? שבו על כל ספסל שתראו. הסיור יחכה לכם.`,
  };
}

// =============================================================================
// 5. FIRST-TIMER DETECTION
// =============================================================================

const FIRST_TIMER_KEY = "musestream_first_timer_complete";
const VISIT_COUNT_KEY = "musestream_visit_count";

/**
 * Check if this is a first-time museum visitor.
 * Uses localStorage — returns true on very first visit.
 */
export function isFirstTimeVisitor(): boolean {
  if (typeof window === "undefined") return false;
  return !localStorage.getItem(FIRST_TIMER_KEY);
}

/**
 * Mark the first-timer experience as complete.
 */
export function completeFirstTimerExperience(): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(FIRST_TIMER_KEY, new Date().toISOString());
  const count = parseInt(localStorage.getItem(VISIT_COUNT_KEY) || "0", 10);
  localStorage.setItem(VISIT_COUNT_KEY, String(count + 1));
}

/**
 * Get visit count.
 */
export function getVisitCount(): number {
  if (typeof window === "undefined") return 0;
  return parseInt(localStorage.getItem(VISIT_COUNT_KEY) || "0", 10);
}

// =============================================================================
// 6. POST-TOUR GUIDANCE — What to do now
// =============================================================================

export interface PostTourGuidance {
  /** Spoken text for the guide */
  spokenText: string;
  /** Individual items for UI display */
  items: { icon: string; text: string }[];
  language: Language;
}

/**
 * Build post-tour logistics for first-timers.
 *
 * First-timers have no idea what to do after a tour. This tells them:
 *   - You can go back to any artwork you liked
 *   - Where to find the exit / gift shop / restrooms
 *   - That the museum has more to see beyond the tour
 *   - They can save the tour and revisit it
 */
export function buildPostTourGuidance(
  museumName: string,
  language: Language,
): PostTourGuidance {
  if (language === "es") {
    return {
      spokenText: `Eso es todo para nuestra visita guiada. Pero ${museumName} tiene mucho más — siéntete libre de explorar por tu cuenta. Puedes volver a cualquier cosa que te haya gustado. Los baños suelen estar cerca de la entrada. Y no hay prisa para irte.`,
      items: [
        { icon: "🔄", text: "Puedes volver a cualquier obra que te gustó" },
        { icon: "🚻", text: "Los baños suelen estar cerca de la entrada" },
        { icon: "🗺️", text: "El museo tiene más para ver — explora libremente" },
        { icon: "🎁", text: "La tienda del museo suele estar cerca de la salida" },
      ],
      language,
    };
  }
  if (language === "he") {
    return {
      spokenText: `זה הכל לסיור המודרך שלנו. אבל ל${museumName} יש הרבה יותר — תרגישו חופשיים לחקור בעצמכם. אפשר לחזור לכל דבר שאהבתם. השירותים בדרך כלל ליד הכניסה. ואין לחץ ללכת.`,
      items: [
        { icon: "🔄", text: "אפשר לחזור לכל יצירה שאהבתם" },
        { icon: "🚻", text: "השירותים בדרך כלל ליד הכניסה" },
        { icon: "🗺️", text: "למוזיאון יש עוד הרבה לראות — חקרו בחופשיות" },
        { icon: "🎁", text: "חנות המוזיאון בדרך כלל ליד היציאה" },
      ],
      language,
    };
  }
  return {
    spokenText: `That's the end of our guided tour. But ${museumName} has way more to see — feel free to wander on your own. You can go back to anything you liked. Restrooms are usually near the entrance. The gift shop is typically near the exit. And there's no rush to leave — take your time.`,
    items: [
      { icon: "🔄", text: "You can go back to any artwork you liked" },
      { icon: "🚻", text: "Restrooms are usually near the entrance" },
      { icon: "🗺️", text: "The museum has much more to see — explore freely" },
      { icon: "🎁", text: "Gift shop is usually near the exit" },
      { icon: "⏰", text: "No rush to leave — take your time" },
    ],
    language,
  };
}
