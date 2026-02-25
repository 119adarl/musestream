/**
 * =============================================================================
 * COUPLE EXPERIENCE ENGINE — A genuinely romantic, shared museum evening
 * =============================================================================
 *
 * Elevates date mode from a flag into a full shared experience:
 *
 *   1. CONVERSATION STARTERS — Thoughtful prompts between stops that spark
 *      real discussion ("Is she smiling or smirking?", "If you could own
 *      one piece here, which would it be?")
 *
 *   2. SHARED FAVORITES WALL — Both partners save moments, building a
 *      collaborative wall of highlights they see together
 *
 *   3. DUAL-DEVICE SYNC — Coordinates playback via the existing group
 *      sync engine so both hear the same narration simultaneously
 *
 *   4. "OUR EVENING" SOUVENIR — Beautiful end-of-visit card with both
 *      partners' highlights, conversation moments, and museum memory
 *
 * Design principles:
 *   - Never awkward or forced
 *   - Prompts are invitations, not requirements
 *   - Shared wall is additive (both contribute, neither gatekeeps)
 *   - Souvenir card is beautiful enough to frame (not a receipt)
 *
 * =============================================================================
 */

import type { VisitPlanStop } from "@/types/tour";
import type { Language, FullLanguageRecord } from "@/lib/i18n/languages";
import { langRecord, getLocalizedTemplate } from "@/lib/i18n/languages";

// =============================================================================
// TYPES — CONVERSATION STARTERS
// =============================================================================

/** A between-stops conversation prompt */
export interface ConversationStarter {
  /** Unique identifier */
  id: string;
  /** The prompt text */
  prompt: string;
  /** Category of conversation */
  category: ConversationCategory;
  /** Related stop (the one just finished) */
  afterStopIndex: number;
  /** Whether this is about a specific artwork detail */
  artworkSpecific: boolean;
  /** Optional follow-up prompt if the first one sparks interest */
  followUp?: string;
  /** Tone */
  tone: "playful" | "reflective" | "curious" | "intimate" | "debate";
}

export type ConversationCategory =
  | "opinion"        // "Do you think..."
  | "preference"     // "If you could..."
  | "observation"    // "Did you notice..."
  | "connection"     // "This reminds me of..."
  | "imagination"    // "Imagine if..."
  | "personal";      // "When was the last time you..."

// =============================================================================
// TYPES — SHARED FAVORITES
// =============================================================================

/** A moment saved by either partner to the shared wall */
export interface SharedFavorite {
  /** Unique ID */
  id: string;
  /** Who saved it ("partner1" or "partner2") */
  savedBy: "partner1" | "partner2";
  /** Display name of the person who saved it */
  savedByName: string;
  /** Stop where this was saved */
  stopIndex: number;
  stopTitle: string;
  /** Why they saved it (optional personal note) */
  note?: string;
  /** When it was saved */
  savedAt: string;
  /** Whether both partners have "loved" this (heart reaction) */
  lovedByBoth: boolean;
  /** Emotional reaction (optional) */
  reaction?: "heart" | "wow" | "think" | "laugh";
}

/** The collaborative shared wall */
export interface SharedFavoritesWall {
  /** All favorites from both partners */
  favorites: SharedFavorite[];
  /** Count by partner */
  partner1Count: number;
  partner2Count: number;
  /** Favorites both loved */
  mutualFavorites: SharedFavorite[];
}

// =============================================================================
// TYPES — OUR EVENING SOUVENIR
// =============================================================================

/** The end-of-visit shareable card data */
export interface OurEveningSouvenir {
  /** Museum name */
  museumName: string;
  /** Date of visit */
  visitDate: string;
  /** Formatted date string */
  visitDateFormatted: string;
  /** Partner names */
  partner1Name: string;
  partner2Name: string;
  /** Duration of the tour (minutes) */
  durationMin: number;
  /** Number of stops visited */
  stopsVisited: number;
  /** Shared favorites (both partners' highlights) */
  highlights: SouvenirHighlight[];
  /** Best conversation moment (if any) */
  favoriteConversation?: {
    prompt: string;
    afterStop: string;
  };
  /** Mutual favorites (things both loved) */
  mutualFavorites: string[];
  /** A romantic closing line */
  closingLine: string;
  /** Museum city for context */
  city?: string;
  /** Language */
  language: Language;
}

export interface SouvenirHighlight {
  /** Stop title */
  title: string;
  /** Who saved it */
  savedBy: string;
  /** Optional note */
  note?: string;
  /** Reaction */
  reaction?: string;
}

// =============================================================================
// TYPES — DUAL-DEVICE SYNC
// =============================================================================

/** Couple sync session */
export interface CoupleSyncSession {
  /** Session ID (shared between devices) */
  sessionId: string;
  /** Who is the "host" device (controls playback) */
  hostDeviceId: string;
  /** Partner device ID */
  partnerDeviceId?: string;
  /** Current sync state */
  syncState: "waiting" | "connected" | "synced" | "disconnected";
  /** Current stop index (synced) */
  currentStopIndex: number;
  /** Playback state (synced) */
  playbackState: "playing" | "paused";
  /** Last sync timestamp */
  lastSyncAt: string;
}

// =============================================================================
// 1. CONVERSATION STARTER GENERATION
// =============================================================================

/**
 * Generate conversation starters based on the stop that just finished.
 * Returns 1-2 prompts tailored to the artwork and the couple context.
 */
export function generateConversationStarters(
  stop: VisitPlanStop,
  stopIndex: number,
  totalStops: number,
  language: Language = "en",
): ConversationStarter[] {
  const starters: ConversationStarter[] = [];
  const narrative = stop.narrative;
  const labels = STARTER_TEMPLATES[language] || STARTER_TEMPLATES.en;

  // Don't generate for every stop — pace them every 2-3 stops
  // and skip the very first and very last
  if (stopIndex === 0 || stopIndex >= totalStops - 1) return [];
  if (stopIndex % 2 === 0 && stopIndex > 2) return []; // Skip even stops after 2

  // ── Artwork-specific starters ──
  if (narrative) {
    // Opinion about the emotional hook
    if (narrative.emotionalHook) {
      starters.push({
        id: `conv_${stopIndex}_opinion`,
        prompt: buildPromptFromTemplate(labels.opinion, stop.title, narrative.emotionalHook),
        category: "opinion",
        afterStopIndex: stopIndex,
        artworkSpecific: true,
        tone: "curious",
        followUp: labels.opinionFollowUp,
      });
    }

    // Observation about a hidden detail
    if (stop.hiddenDetailMoment) {
      const detail = typeof stop.hiddenDetailMoment === "object" && "detail" in stop.hiddenDetailMoment
        ? (stop.hiddenDetailMoment as any).detail : null;
      if (detail) {
        starters.push({
          id: `conv_${stopIndex}_observation`,
          prompt: buildPromptFromTemplate(labels.observation, stop.title, detail),
          category: "observation",
          afterStopIndex: stopIndex,
          artworkSpecific: true,
          tone: "playful",
        });
      }
    }
  }

  // ── Generic romantic starters (when we don't have artwork-specific ones) ──
  if (starters.length === 0) {
    const generic = selectGenericStarter(stopIndex, totalStops, language);
    if (generic) starters.push(generic);
  }

  // Cap at 1 to not overwhelm
  return starters.slice(0, 1);
}

function buildPromptFromTemplate(template: string, title: string, context: string): string {
  return template
    .replace("{title}", title)
    .replace("{context}", context.length > 80 ? context.slice(0, 77) + "..." : context);
}

function selectGenericStarter(
  stopIndex: number,
  totalStops: number,
  language: Language,
): ConversationStarter | null {
  const labels = GENERIC_STARTERS[language] || GENERIC_STARTERS.en;
  const position = stopIndex / totalStops;
  let pool: typeof labels.early;
  let tone: ConversationStarter["tone"];

  if (position < 0.35) {
    pool = labels.early;
    tone = "playful";
  } else if (position < 0.7) {
    pool = labels.middle;
    tone = "curious";
  } else {
    pool = labels.late;
    tone = "reflective";
  }

  // Deterministic pick based on stop index to avoid randomness
  const pick = pool[stopIndex % pool.length];
  if (!pick) return null;

  return {
    id: `conv_${stopIndex}_generic`,
    prompt: pick,
    category: "personal",
    afterStopIndex: stopIndex,
    artworkSpecific: false,
    tone,
  };
}

// =============================================================================
// 2. SHARED FAVORITES WALL
// =============================================================================

/**
 * Build the shared favorites wall from both partners' saves.
 */
export function buildSharedWall(favorites: SharedFavorite[]): SharedFavoritesWall {
  const sorted = [...favorites].sort(
    (a, b) => new Date(a.savedAt).getTime() - new Date(b.savedAt).getTime(),
  );

  const partner1Count = sorted.filter(f => f.savedBy === "partner1").length;
  const partner2Count = sorted.filter(f => f.savedBy === "partner2").length;

  // Find mutual favorites: same stop saved by both
  const stopMap = new Map<number, SharedFavorite[]>();
  for (const fav of sorted) {
    const list = stopMap.get(fav.stopIndex) || [];
    list.push(fav);
    stopMap.set(fav.stopIndex, list);
  }

  const mutualFavorites: SharedFavorite[] = [];
  for (const [, favs] of stopMap) {
    const hasBoth = favs.some(f => f.savedBy === "partner1") &&
      favs.some(f => f.savedBy === "partner2");
    if (hasBoth) {
      // Mark both as lovedByBoth
      for (const f of favs) {
        f.lovedByBoth = true;
        mutualFavorites.push(f);
      }
    }
  }

  return {
    favorites: sorted,
    partner1Count,
    partner2Count,
    mutualFavorites,
  };
}

/**
 * Create a shared favorite from a stop.
 */
export function createSharedFavorite(
  savedBy: "partner1" | "partner2",
  savedByName: string,
  stop: VisitPlanStop,
  stopIndex: number,
  note?: string,
  reaction?: SharedFavorite["reaction"],
): SharedFavorite {
  return {
    id: `fav_${savedBy}_${stopIndex}_${Date.now()}`,
    savedBy,
    savedByName,
    stopIndex,
    stopTitle: stop.title,
    note,
    savedAt: new Date().toISOString(),
    lovedByBoth: false,
    reaction,
  };
}

// =============================================================================
// 3. OUR EVENING SOUVENIR
// =============================================================================

/**
 * Build the "Our Evening at [Museum]" souvenir card.
 */
export function buildOurEveningSouvenir(params: {
  museumName: string;
  city?: string;
  partner1Name: string;
  partner2Name: string;
  visitDate: Date;
  durationMin: number;
  stopsVisited: number;
  favorites: SharedFavorite[];
  conversationStarters: ConversationStarter[];
  language: Language;
}): OurEveningSouvenir {
  const lang = params.language;
  const labels = SOUVENIR_LABELS[lang] || SOUVENIR_LABELS.en;

  // Build highlights from favorites
  const highlights: SouvenirHighlight[] = params.favorites
    .slice(0, 6) // Max 6 highlights
    .map(f => ({
      title: f.stopTitle,
      savedBy: f.savedByName,
      note: f.note,
      reaction: f.reaction,
    }));

  // Find mutual favorites
  const wall = buildSharedWall(params.favorites);
  const mutualTitles = [...new Set(wall.mutualFavorites.map(f => f.stopTitle))];

  // Pick a favorite conversation
  const favoriteConv = params.conversationStarters.length > 0
    ? {
      prompt: params.conversationStarters[0].prompt,
      afterStop: `Stop ${params.conversationStarters[0].afterStopIndex + 1}`,
    }
    : undefined;

  // Format date
  const visitDateFormatted = formatSouvenirDate(params.visitDate, lang);

  // Generate closing line
  const closingLine = generateClosingLine(
    params.museumName,
    mutualTitles,
    params.partner1Name,
    params.partner2Name,
    lang,
  );

  return {
    museumName: params.museumName,
    visitDate: params.visitDate.toISOString(),
    visitDateFormatted,
    partner1Name: params.partner1Name,
    partner2Name: params.partner2Name,
    durationMin: params.durationMin,
    stopsVisited: params.stopsVisited,
    highlights,
    favoriteConversation: favoriteConv,
    mutualFavorites: mutualTitles,
    closingLine,
    city: params.city,
    language: lang,
  };
}

function formatSouvenirDate(date: Date, lang: Language): string {
  const options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  };
  const locale = lang === "he" ? "he-IL" : lang === "es" ? "es-ES" : "en-US";
  return date.toLocaleDateString(locale, options);
}

function generateClosingLine(
  museumName: string,
  mutualFavorites: string[],
  p1: string,
  p2: string,
  lang: Language,
): string {
  const labels = CLOSING_LINES[lang] || CLOSING_LINES.en;

  if (mutualFavorites.length > 0) {
    return labels.withMutual
      .replace("{museum}", museumName)
      .replace("{piece}", mutualFavorites[0])
      .replace("{p1}", p1)
      .replace("{p2}", p2);
  }

  return labels.generic
    .replace("{museum}", museumName)
    .replace("{p1}", p1)
    .replace("{p2}", p2);
}

// =============================================================================
// 4. DUAL-DEVICE SYNC HELPERS
// =============================================================================

/**
 * Generate a couple sync session ID.
 * Short and memorable for typing on a second device.
 */
export function generateCoupleSyncId(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // No I/O/0/1 for clarity
  let id = "";
  for (let i = 0; i < 4; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

/**
 * Create an initial couple sync session.
 */
export function createCoupleSyncSession(hostDeviceId: string): CoupleSyncSession {
  return {
    sessionId: generateCoupleSyncId(),
    hostDeviceId,
    syncState: "waiting",
    currentStopIndex: 0,
    playbackState: "paused",
    lastSyncAt: new Date().toISOString(),
  };
}

/**
 * Build the join URL for the partner device.
 */
export function buildCoupleJoinUrl(syncSessionId: string, museumId: string): string {
  if (typeof window === "undefined") return "";
  const params = new URLSearchParams({
    museum: museumId,
    couple: "true",
    sync: syncSessionId,
  });
  return `${window.location.origin}/visit?${params.toString()}`;
}

// =============================================================================
// 5. LOCALIZED TEMPLATES
// =============================================================================

const STARTER_TEMPLATES: FullLanguageRecord<{
  opinion: string;
  opinionFollowUp: string;
  observation: string;
}> = langRecord({
  en: {
    opinion: "What do you think — does \"{title}\" make you feel hopeful or melancholy?",
    opinionFollowUp: "I wonder what the artist would say about that...",
    observation: "Did you catch this? {context}",
  },
  es: {
    opinion: "¿Qué piensas — \"{title}\" te hace sentir esperanza o melancolía?",
    opinionFollowUp: "Me pregunto qué diría el artista sobre eso...",
    observation: "¿Te fijaste en esto? {context}",
  },
  he: {
    opinion: "מה דעתך — \"{title}\" גורם לך להרגיש תקווה או מלנכוליה?",
    opinionFollowUp: "מעניין מה האמן היה אומר על זה...",
    observation: "שמת לב לזה? {context}",
  },
});

const GENERIC_STARTERS: FullLanguageRecord<{
  early: string[];
  middle: string[];
  late: string[];
}> = langRecord({
  en: {
    early: [
      "If you could take one piece home tonight, which would it be so far?",
      "Quick — what's the first word that comes to mind about this room?",
      "Is this what you expected? Better or different?",
    ],
    middle: [
      "If the artist of that last piece were here right now, what would you ask them?",
      "Does anything here remind you of a place we've been together?",
      "Which piece would look best in our living room?",
    ],
    late: [
      "What surprised you most tonight?",
      "If you had to describe this evening in three words, what would they be?",
      "Which moment will you remember a month from now?",
    ],
  },
  es: {
    early: [
      "Si pudieras llevarte una pieza a casa esta noche, ¿cuál sería hasta ahora?",
      "Rápido — ¿cuál es la primera palabra que te viene a la mente sobre esta sala?",
      "¿Es lo que esperabas? ¿Mejor o diferente?",
    ],
    middle: [
      "Si el artista de esa última pieza estuviera aquí ahora, ¿qué le preguntarías?",
      "¿Algo aquí te recuerda a un lugar donde hemos estado juntos?",
      "¿Qué pieza quedaría mejor en nuestro salón?",
    ],
    late: [
      "¿Qué te sorprendió más esta noche?",
      "Si tuvieras que describir esta noche en tres palabras, ¿cuáles serían?",
      "¿Qué momento recordarás dentro de un mes?",
    ],
  },
  he: {
    early: [
      "אם יכולת לקחת יצירה אחת הביתה הערב, מה היית בוחר/ת עד עכשיו?",
      "מהר — מה המילה הראשונה שעולה לך על החדר הזה?",
      "זה מה שציפית? יותר טוב או שונה?",
    ],
    middle: [
      "אם האמן של היצירה האחרונה היה כאן עכשיו, מה היית שואל/ת אותו?",
      "משהו כאן מזכיר לך מקום שהיינו בו ביחד?",
      "איזו יצירה הכי תתאים לסלון שלנו?",
    ],
    late: [
      "מה הכי הפתיע אותך הערב?",
      "אם היית צריך/ה לתאר את הערב הזה בשלוש מילים, מה הן היו?",
      "איזה רגע תזכור/י בעוד חודש?",
    ],
  },
});

const SOUVENIR_LABELS: FullLanguageRecord<{
  title: string;
  highlights: string;
  conversation: string;
  together: string;
  duration: string;
}> = langRecord({
  en: {
    title: "Our Evening at {museum}",
    highlights: "Our highlights",
    conversation: "A moment between us",
    together: "We both loved",
    duration: "{min} minutes together",
  },
  es: {
    title: "Nuestra noche en {museum}",
    highlights: "Nuestros momentos favoritos",
    conversation: "Un momento entre nosotros",
    together: "Ambos amamos",
    duration: "{min} minutos juntos",
  },
  he: {
    title: "הערב שלנו ב{museum}",
    highlights: "הרגעים שלנו",
    conversation: "רגע בינינו",
    together: "שנינו אהבנו",
    duration: "{min} דקות ביחד",
  },
});

const CLOSING_LINES: FullLanguageRecord<{
  withMutual: string;
  generic: string;
}> = langRecord({
  en: {
    withMutual: "You both stopped at \"{piece}\" — some things you just see the same way.",
    generic: "An evening of art, conversation, and each other. That's what {museum} was tonight.",
  },
  es: {
    withMutual: "Ambos se detuvieron en \"{piece}\" — algunas cosas simplemente las ven igual.",
    generic: "Una noche de arte, conversación y compañía. Eso fue {museum} esta noche.",
  },
  he: {
    withMutual: "שניכם עצרתם ליד \"{piece}\" — יש דברים שפשוט רואים באותו אופן.",
    generic: "ערב של אמנות, שיחה, ואחד השני. זה מה שהיה {museum} הערב.",
  },
});

// =============================================================================
// 6. COUPLE-SPECIFIC NARRATION ADJUSTMENTS
// =============================================================================

export type CoupleNarrationStyle =
  | "shared_viewing"   // "Stand together here and look from the same angle..."
  | "split_viewing"    // "One of you look left, the other right — share what you see..."
  | "emotional"        // "What does this make you feel? Share with each other..."
  | "relational";      // "This artist created this for someone they loved..."

export interface CoupleNarrationAdjustment {
  style: CoupleNarrationStyle;
  prefix: string;
  suffix: string;
}

export function getCoupleNarrationAdjustment(
  stopIndex: number,
  totalStops: number,
  language: Language = "en",
): CoupleNarrationAdjustment {
  const templates = COUPLE_NARRATION_TEMPLATES[language] || COUPLE_NARRATION_TEMPLATES.en;
  const position = totalStops > 0 ? stopIndex / totalStops : 0;

  if (position < 0.25) {
    return {
      style: "shared_viewing",
      prefix: templates.sharedViewing.prefix,
      suffix: templates.sharedViewing.suffix,
    };
  } else if (position < 0.5) {
    const isEven = stopIndex % 2 === 0;
    return isEven ? {
      style: "split_viewing",
      prefix: templates.splitViewing.prefix,
      suffix: templates.splitViewing.suffix,
    } : {
      style: "emotional",
      prefix: templates.emotional.prefix,
      suffix: templates.emotional.suffix,
    };
  } else if (position < 0.75) {
    return {
      style: "relational",
      prefix: templates.relational.prefix,
      suffix: templates.relational.suffix,
    };
  } else {
    return {
      style: "emotional",
      prefix: templates.emotional.prefix,
      suffix: templates.emotional.suffix,
    };
  }
}

export function generateSharedMemoryCard(
  partner1Name: string,
  partner2Name: string,
  museumName: string,
  date: Date,
  partner1Favorite: string,
  partner2Favorite: string,
  language: Language = "en",
): {
  title: string;
  subtitle: string;
  partner1Line: string;
  partner2Line: string;
  shareText: string;
} {
  const templates = MEMORY_CARD_TEMPLATES[language] || MEMORY_CARD_TEMPLATES.en;
  const dateStr = date.toLocaleDateString(
    language === "he" ? "he-IL" : language === "es" ? "es-ES" : "en-US",
    { month: "long", day: "numeric", year: "numeric" },
  );

  return {
    title: templates.title.replace("{museum}", museumName),
    subtitle: templates.subtitle.replace("{date}", dateStr),
    partner1Line: templates.favoriteLine
      .replace("{name}", partner1Name)
      .replace("{artwork}", partner1Favorite),
    partner2Line: templates.favoriteLine
      .replace("{name}", partner2Name)
      .replace("{artwork}", partner2Favorite),
    shareText: templates.shareText
      .replace("{p1}", partner1Name)
      .replace("{p2}", partner2Name)
      .replace("{museum}", museumName),
  };
}

const COUPLE_NARRATION_TEMPLATES: FullLanguageRecord<{
  sharedViewing: { prefix: string; suffix: string };
  splitViewing: { prefix: string; suffix: string };
  emotional: { prefix: string; suffix: string };
  relational: { prefix: string; suffix: string };
}> = langRecord({
  en: {
    sharedViewing: {
      prefix: "Stand together here and look at this from the same angle...",
      suffix: "Take a moment to share what you both see.",
    },
    splitViewing: {
      prefix: "Here's something fun — one of you look at the left half, the other at the right. Then share what you see...",
      suffix: "Compare notes. You might be surprised how differently you read the same image.",
    },
    emotional: {
      prefix: "This one speaks to something deeper...",
      suffix: "Turn to each other — does this mean the same thing to both of you?",
    },
    relational: {
      prefix: "The story behind this piece is about connection — not unlike the two of you being here tonight...",
      suffix: "Some art is better experienced together. This is one of those pieces.",
    },
  },
  es: {
    sharedViewing: {
      prefix: "Párate juntos aquí y miren desde el mismo ángulo...",
      suffix: "Tómense un momento para compartir lo que ambos ven.",
    },
    splitViewing: {
      prefix: "Algo divertido — uno mire la mitad izquierda, el otro la derecha. Luego compartan...",
      suffix: "Comparen notas. Quizás les sorprenda lo diferente que leen la misma imagen.",
    },
    emotional: {
      prefix: "Esta habla de algo más profundo...",
      suffix: "Mírense — ¿esto significa lo mismo para ambos?",
    },
    relational: {
      prefix: "La historia detrás de esta pieza es sobre conexión — no muy diferente a ustedes dos aquí esta noche...",
      suffix: "Algunas obras son mejores en compañía. Esta es una de ellas.",
    },
  },
  he: {
    sharedViewing: {
      prefix: "עמדו כאן ביחד והסתכלו מאותה זווית...",
      suffix: "קחו רגע לשתף מה שניכם רואים.",
    },
    splitViewing: {
      prefix: "הנה משהו כיף — אחד מכם מסתכל על החצי השמאלי, השני על הימני. אחר כך שתפו...",
      suffix: "השוו הערות. אולי תופתעו כמה שונה אתם קוראים את אותה תמונה.",
    },
    emotional: {
      prefix: "הזו מדברת על משהו עמוק יותר...",
      suffix: "תסתכלו אחד על השני — האם זה אומר אותו דבר לשניכם?",
    },
    relational: {
      prefix: "הסיפור מאחורי היצירה הזו הוא על חיבור — לא שונה משניכם שנמצאים כאן הערב...",
      suffix: "יש אמנות שעדיף לחוות ביחד. זו אחת כזו.",
    },
  },
});

const MEMORY_CARD_TEMPLATES: FullLanguageRecord<{
  title: string;
  subtitle: string;
  favoriteLine: string;
  shareText: string;
}> = langRecord({
  en: {
    title: "Your museum date at {museum}",
    subtitle: "{date}",
    favoriteLine: "{name}'s favorite: {artwork}",
    shareText: "{p1} & {p2} had a museum date at {museum}",
  },
  es: {
    title: "Su cita en el museo {museum}",
    subtitle: "{date}",
    favoriteLine: "Favorito de {name}: {artwork}",
    shareText: "{p1} y {p2} tuvieron una cita en {museum}",
  },
  he: {
    title: "הדייט שלכם במוזיאון {museum}",
    subtitle: "{date}",
    favoriteLine: "המועדף/ת של {name}: {artwork}",
    shareText: "{p1} ו{p2} היו בדייט ב{museum}",
  },
});

// =============================================================================
// EXPORTS FOR LABELS (used by UI components)
// =============================================================================

export { SOUVENIR_LABELS, CLOSING_LINES };
