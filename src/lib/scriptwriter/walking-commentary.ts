/**
 * =============================================================================
 * WALKING COMMENTARY — Pass-by narration and ambient content
 * =============================================================================
 *
 * Generates brief, natural-sounding commentary spoken while the visitor
 * walks between stops. This keeps the museum feeling alive, even when
 * there's no static pass-by data from the museum provider.
 *
 * The commentary system draws on:
 *   1. Gallery/section descriptions from the DB or static data
 *   2. Section theme keywords (e.g., "Impressionism", "Ancient Egypt")
 *   3. Notable objects in the galleries being traversed
 *   4. The relationship between the previous and next stop
 *
 * RULES (from AGENTS.md):
 *   - Gallery numbers are FORBIDDEN in narration (§6)
 *   - Must feel like a live guide walking beside you (§7)
 *   - LIMITED to 1-2 sentences per segment — no info dumps while moving
 */

import type { Language, FullLanguageRecord } from "@/lib/i18n/languages";
import { langRecord } from "@/lib/i18n/languages";

// ── Input types ──────────────────────────────────────────────────────────────

export interface WalkingSegmentContext {
  /** Title/name of the previous stop */
  prevStopTitle: string;
  /** Title/name of the next stop */
  nextStopTitle: string;
  /** Name of the gallery/section the visitor is leaving */
  fromSectionName?: string;
  /** Name of the gallery/section the visitor is entering */
  toSectionName?: string;
  /** Theme/description of the section being entered */
  toSectionTheme?: string;
  /** Notable objects in the galleries between the two stops */
  nearbyObjects?: { title: string; artist?: string; period?: string }[];
  /** The stop order (1-based) within the tour */
  stopOrder: number;
  /** Total number of stops */
  totalStops: number;
  /** Language for the output */
  language: Language;
}

export interface GeneratedWalkingCommentary {
  /** The plain-text commentary (1-2 sentences, guide voice) */
  text: string;
  /** What kind of commentary this is */
  kind: "thematic-transition" | "ambient-atmosphere" | "nearby-object" | "generic";
}

// ── Gallery number stripping ─────────────────────────────────────────────────

const GALLERY_NUMBER_RE = /\b(?:gallery|room|hall|sala|galería|אולם)\s*#?\d+\b/gi;

function stripGalleryNumbers(text: string): string {
  return text.replace(GALLERY_NUMBER_RE, "").replace(/\s{2,}/g, " ").trim();
}

// ── Template pools ───────────────────────────────────────────────────────────

const THEMATIC_TRANSITIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "As we walk through here, notice the shift from {from} to {to}...",
    "Feel how the mood changes as we move toward {to}...",
    "We're crossing into different territory now — {to} has a very different energy.",
    "You'll feel the space change around you. {to} tells a different kind of story.",
    "Something shifts here. The art ahead of us comes from a completely different world.",
  ],
  es: [
    "Mientras caminamos, nota cómo el ambiente cambia hacia {to}...",
    "Siente cómo el espacio cambia a nuestro alrededor mientras avanzamos...",
    "Estamos cruzando hacia otro territorio — {to} tiene una energía muy distinta.",
    "El espacio cambia aquí. Lo que viene cuenta una historia diferente.",
    "Algo se transforma aquí. El arte que nos espera viene de otro mundo.",
  ],
  he: [
    "...שים לב איך האווירה משתנה כשאנחנו עוברים לכיוון {to}",
    "...תרגיש את השינוי בחלל כשנתקדם",
    ".אנחנו חוצים לטריטוריה אחרת — {to} עם אנרגיה שונה לגמרי",
    ".החלל משתנה כאן. מה שלפנינו מספר סיפור אחר",
    ".משהו משתנה כאן. האמנות שלפנינו מגיעה מעולם אחר לחלוטין",
  ],
});

const AMBIENT_ATMOSPHERE: FullLanguageRecord<string[]> = langRecord({
  en: [
    "The light changes here — notice how these rooms feel different.",
    "Take a breath. The ceilings are higher here. The museum is giving the art room to breathe.",
    "Listen to the quiet in this corridor. That's intentional — the museum designed it this way.",
    "Glance at the floors and walls as we walk. Even the architecture is part of the experience.",
    "The air feels different here. There's a reason museums control every detail of the environment.",
    "These hallways aren't empty space — they're transitions. The museum wants you to reset before what's next.",
  ],
  es: [
    "La luz cambia aquí — nota cómo estas salas se sienten diferentes.",
    "Respira. Los techos son más altos aquí. El museo le da espacio al arte.",
    "Escucha el silencio en este pasillo. Es intencional.",
    "Mira los pisos y paredes mientras caminamos. Hasta la arquitectura es parte de la experiencia.",
    "El aire se siente diferente aquí. El museo controla cada detalle del ambiente.",
    "Estos pasillos no son espacio vacío — son transiciones. El museo quiere que te resetees.",
  ],
  he: [
    ".התאורה משתנה כאן — שים לב איך החדרים האלה מרגישים אחרת",
    ".קח נשימה. התקרות גבוהות יותר כאן. המוזיאון נותן לאמנות מקום לנשום",
    ".תקשיב לשקט במסדרון הזה. זה מכוון",
    ".הסתכל על הרצפות והקירות בזמן שאנחנו הולכים. גם האדריכלות היא חלק מהחוויה",
    ".האוויר מרגיש אחרת כאן. יש סיבה שמוזיאונים שולטים בכל פרט של הסביבה",
    ".המסדרונות האלה לא חלל ריק — הם מעברים. המוזיאון רוצה שתאפס לפני מה שבא",
  ],
});

const NEARBY_OBJECT_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "If you glance to your side, you might catch \"{title}\" — worth a look even though we're not stopping.",
    "We're passing \"{title}\" right about now. Some of the best things in a museum are the ones you almost miss.",
    "Look around — \"{title}\" is somewhere in here. Not on our route, but beautiful.",
    "Keep your eyes open as we walk. There's a {period} piece by {artist} that's easy to miss.",
  ],
  es: [
    "Si miras a tu lado, podrías ver \"{title}\" — vale la pena aunque no nos detengamos.",
    "Estamos pasando \"{title}\" justo ahora. Algunas de las mejores cosas son las que casi te pierdes.",
    "Mira alrededor — \"{title}\" está por aquí. No está en nuestra ruta, pero es hermosa.",
    "Mantén los ojos abiertos. Hay una pieza {period} de {artist} que es fácil de pasar por alto.",
  ],
  he: [
    ".אם תסתכל לצד, אולי תתפוס את \"{title}\" — שווה מבט גם אם לא נעצור",
    ".אנחנו עוברים ליד \"{title}\" בדיוק עכשיו. חלק מהדברים הכי טובים הם אלה שכמעט מפספסים",
    ".הסתכל סביבך — \"{title}\" נמצאת כאן איפשהו. לא במסלול שלנו, אבל יפה",
    ".שמור עיניים פקוחות. יש כאן יצירת {period} של {artist} שקל לפספס",
  ],
});

const GENERIC_WALKING: FullLanguageRecord<string[]> = langRecord({
  en: [
    "We're almost there. Take your time — there's no rush.",
    "Just a short walk now. Take in the space around you.",
    "Follow me this way. I want to show you something.",
    "Let your eyes wander while we walk. Museums reward the curious.",
  ],
  es: [
    "Ya casi llegamos. Tómate tu tiempo — no hay prisa.",
    "Solo una caminata corta ahora. Disfruta el espacio.",
    "Sígueme por aquí. Quiero mostrarte algo.",
    "Deja que tus ojos paseen mientras caminamos. Los museos premian a los curiosos.",
  ],
  he: [
    ".כמעט הגענו. קח את הזמן — אין לחץ",
    ".רק הליכה קצרה עכשיו. תספוג את החלל סביבך",
    ".בוא אחריי לכאן. אני רוצה להראות לך משהו",
    ".תן לעיניים לשוטט בזמן שאנחנו הולכים. מוזיאונים מתגמלים סקרנות",
  ],
});

// ── Deterministic selection (avoids same phrase twice in a row) ───────────

function pickTemplate(
  pool: string[],
  seed: number,
): string {
  return pool[seed % pool.length];
}

// ── Main generator ───────────────────────────────────────────────────────────

/**
 * Generate 1-2 sentences of walking commentary for a transition between
 * two tour stops. The output is in first-person guide voice, never
 * includes gallery numbers, and is limited to keep cognitive load low
 * while the visitor is physically moving.
 */
export function generateWalkingCommentary(
  ctx: WalkingSegmentContext,
): GeneratedWalkingCommentary {
  const lang = ctx.language ?? "en";
  const seed = ctx.stopOrder + ctx.totalStops;

  // Strategy 1: If we're changing sections and have theme info, do a thematic transition
  if (
    ctx.fromSectionName &&
    ctx.toSectionName &&
    ctx.fromSectionName !== ctx.toSectionName
  ) {
    const template = pickTemplate(THEMATIC_TRANSITIONS[lang] ?? THEMATIC_TRANSITIONS.en, seed);
    const text = template
      .replace(/\{from\}/g, sanitizeSectionName(ctx.fromSectionName))
      .replace(/\{to\}/g, sanitizeSectionName(ctx.toSectionName));
    return { text: stripGalleryNumbers(text), kind: "thematic-transition" };
  }

  // Strategy 2: Mention a notable nearby object (1 only — no info dump)
  if (ctx.nearbyObjects && ctx.nearbyObjects.length > 0) {
    const obj = ctx.nearbyObjects[seed % ctx.nearbyObjects.length];
    const pool = NEARBY_OBJECT_TEMPLATES[lang] ?? NEARBY_OBJECT_TEMPLATES.en;

    // Filter to templates that match available data
    const usable = pool.filter(t => {
      if (t.includes("{artist}") && !obj.artist) return false;
      if (t.includes("{period}") && !obj.period) return false;
      return true;
    });
    const template = pickTemplate(usable.length > 0 ? usable : pool.slice(0, 2), seed);
    const text = template
      .replace(/\{title\}/g, obj.title)
      .replace(/\{artist\}/g, obj.artist || "an artist")
      .replace(/\{period\}/g, obj.period || "earlier");
    return { text: stripGalleryNumbers(text), kind: "nearby-object" };
  }

  // Strategy 3: Ambient atmospheric cue (every 2nd-3rd transition)
  if (seed % 3 !== 0) {
    const template = pickTemplate(AMBIENT_ATMOSPHERE[lang] ?? AMBIENT_ATMOSPHERE.en, seed);
    return { text: stripGalleryNumbers(template), kind: "ambient-atmosphere" };
  }

  // Strategy 4: Generic but warm walking line
  const template = pickTemplate(GENERIC_WALKING[lang] ?? GENERIC_WALKING.en, seed);
  return { text: stripGalleryNumbers(template), kind: "generic" };
}

/**
 * Strip gallery/room numbers from a section name for narration.
 * "Gallery 774 – European Paintings" → "European Paintings"
 */
function sanitizeSectionName(name: string): string {
  let clean = name
    .replace(/\b(?:Gallery|Room|Hall|Sala|Galería|אולם)\s*#?\d+\s*[-–—:]?\s*/gi, "")
    .trim();
  // If everything was removed, use a generic label
  if (!clean) clean = "this area";
  return clean;
}
