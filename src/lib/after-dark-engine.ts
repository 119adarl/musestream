/**
 * =============================================================================
 * AFTER-DARK ENGINE — Special Events & Evening Tour Experience
 * =============================================================================
 *
 * Five systems:
 *
 *   1. MUSEUM EVENT CALENDAR   — Event data, auto-detect special hours, ticketing
 *   2. ATMOSPHERE ENGINE       — Time-of-day voice/pacing/narration adaptation
 *   3. THEMED CONTENT OVERLAY  — Event-curated artwork lists + narrative threads
 *   4. SOCIAL PULSE            — Anonymous event-attendee favorites & crowd flow
 *   5. AFTER-DARK SESSION      — Orchestrates all of the above into a unified flow
 *
 * Builds on existing:
 *   - MUSEUM_HOURS from express-mode-engine.ts (operating hours)
 *   - GuideCharacter + SSMLStyleConfig from guide-characters.ts (voice modulation)
 *   - TemporaryExhibition from exhibition-engine.ts (exhibition data)
 *   - SocialMode from social-context.ts (couple/friends modes)
 *
 * =============================================================================
 */

import type { SSMLStyleConfig, GuideCharacter } from "./tts/guide-characters";

// =============================================================================
// 1. MUSEUM EVENT CALENDAR
// =============================================================================

export type EventType =
  | "after_hours"       // General after-hours access (members, donors)
  | "gala"              // Formal gala / fundraiser
  | "themed_night"      // Themed evening ("Love & Loss", "Neon & Noir")
  | "live_music"        // DJ set / jazz / classical in the galleries
  | "artist_talk"       // Living artist or curator talk
  | "members_preview"   // Members-only early/extended access
  | "family_night"      // Family-oriented evening event
  | "community_night"   // Free/reduced admission community events
  | "film_screening"    // Film shown in gallery or auditorium
  | "workshop";         // Hands-on creative workshop

export type EventStatus = "upcoming" | "active" | "past" | "cancelled";

export interface EventSchedule {
  /** Event doors open */
  doorsOpen: string;   // "18:00"
  /** Event starts (first activity) */
  eventStart: string;  // "18:30"
  /** Event ends */
  eventEnd: string;    // "22:00"
  /** Last entry */
  lastEntry: string;   // "20:30"
}

export interface EventTheme {
  /** Theme title */
  title: string;
  /** Short description */
  description: string;
  /** Emotional keywords for narration adaptation */
  keywords: string[];
  /** Curated artwork IDs for this theme */
  curatedArtworkIds: string[];
  /** Narrative thread connecting the curated works */
  narrativeThread: string;
}

export interface MuseumEvent {
  id: string;
  museumId: string;
  /** Event display name */
  title: string;
  /** Subtitle/tagline */
  subtitle: string;
  type: EventType;
  status: EventStatus;
  /** ISO date (YYYY-MM-DD) */
  date: string;
  schedule: EventSchedule;
  /** Theme (null for generic after-hours) */
  theme: EventTheme | null;
  /** Ticket required */
  requiresTicket: boolean;
  /** Price (null = free / included with admission) */
  price: string | null;
  /** Expected attendance */
  expectedAttendance: number;
  /** Is this a recurring event? */
  recurring: boolean;
  /** Recurrence pattern (e.g., "first_friday", "third_thursday") */
  recurrencePattern: string | null;
  /** Special galleries open for this event */
  openGalleries: string[];
  /** Galleries closed or restricted */
  closedGalleries: string[];
  /** Whether alcohol is served (affects narration tone) */
  hasBar: boolean;
  /** Live music or DJ */
  hasLiveMusic: boolean;
  /** Data source */
  source: "partner_api" | "website_scrape" | "manual";
}

/**
 * Known museum events calendar.
 * In production, this syncs with museum partner APIs and website scrapes.
 *
 * ⚠️  PLACEHOLDER DATA — NOT VERIFIED
 * The events below are ILLUSTRATIVE EXAMPLES for development and testing.
 * They do NOT represent real, confirmed museum events. Before any public
 * deployment, this data MUST be replaced with verified event data from
 * official museum partner APIs or confirmed website sources.
 *
 * Presenting fabricated events under real museum names is a LEGAL AND
 * REPUTATIONAL RISK (misleading visitors, trademark misuse, false advertising).
 * Production code MUST gate event display behind `source !== "manual"`.
 */
export const MUSEUM_EVENTS: Record<string, MuseumEvent[]> = {
  met: [
    {
      id: "met-friday-nights",
      museumId: "met",
      title: "MetFridays",
      subtitle: "Art, music, and cocktails every Friday evening",
      type: "after_hours",
      status: "active",
      date: "2026-02-13",
      schedule: { doorsOpen: "17:00", eventStart: "17:30", eventEnd: "21:00", lastEntry: "20:00" },
      theme: null,
      requiresTicket: false,
      price: null,
      expectedAttendance: 3500,
      recurring: true,
      recurrencePattern: "every_friday",
      openGalleries: ["european-paintings", "modern-contemporary", "egyptian", "american-wing"],
      closedGalleries: [],
      hasBar: true,
      hasLiveMusic: true,
      source: "manual",
    },
    {
      id: "met-gala-love-loss",
      museumId: "met",
      title: "Love & Loss",
      subtitle: "An evening exploring art's deepest emotions",
      type: "themed_night",
      status: "active",
      date: "2026-02-14",
      schedule: { doorsOpen: "19:00", eventStart: "19:30", eventEnd: "23:00", lastEntry: "21:30" },
      theme: {
        title: "Love & Loss",
        description: "This themed tour features 12 works spanning 3,000 years that explore love in its most tender — and devastating — forms.",
        keywords: ["love", "loss", "longing", "devotion", "grief", "passion", "tenderness"],
        curatedArtworkIds: [
          "met-434004", "met-436535", "met-437329", "met-459027",
          "met-438012", "met-247001", "met-435868", "met-484478",
          "met-437990", "met-436524", "met-438821", "met-486606",
        ],
        narrativeThread: "From the ancient Egyptian embrace of eternal love to Rodin's desperate kiss, tonight we follow a single thread: what happens when love meets time.",
      },
      requiresTicket: true,
      price: "$65",
      expectedAttendance: 800,
      recurring: false,
      recurrencePattern: null,
      openGalleries: ["european-paintings", "sculpture-garden", "egyptian", "modern-contemporary"],
      closedGalleries: ["arms-armor", "musical-instruments"],
      hasBar: true,
      hasLiveMusic: true,
      source: "manual",
    },
  ],
  aic: [
    {
      id: "aic-after-hours-feb",
      museumId: "aic",
      title: "After Hours at AIC",
      subtitle: "Members-only evening access with wine & small plates",
      type: "members_preview",
      status: "active",
      date: "2026-02-12",
      schedule: { doorsOpen: "18:00", eventStart: "18:30", eventEnd: "21:00", lastEntry: "20:00" },
      theme: null,
      requiresTicket: true,
      price: "Members free",
      expectedAttendance: 600,
      recurring: true,
      recurrencePattern: "second_thursday",
      openGalleries: ["impressionism", "modern-wing", "american-art"],
      closedGalleries: ["asian-art"],
      hasBar: true,
      hasLiveMusic: false,
      source: "manual",
    },
  ],
  rijksmuseum: [
    {
      id: "rijks-friday-night",
      museumId: "rijksmuseum",
      title: "Rijks After Hours",
      subtitle: "Friday evening — the Night Watch in a different light",
      type: "after_hours",
      status: "active",
      date: "2026-02-13",
      schedule: { doorsOpen: "18:00", eventStart: "18:30", eventEnd: "22:00", lastEntry: "21:00" },
      theme: {
        title: "Neon & Noir",
        description: "Rembrandt's masterpieces illuminated by dramatic spotlighting. See the Golden Age in a new light.",
        keywords: ["drama", "shadow", "light", "contrast", "mystery", "golden-age"],
        curatedArtworkIds: [
          "rijks-sk-c-5", "rijks-sk-a-3066", "rijks-sk-a-4050",
          "rijks-sk-c-6", "rijks-sk-a-1505", "rijks-sk-a-2344",
        ],
        narrativeThread: "Tonight the galleries are darker than usual — on purpose. Rembrandt painted for candlelight. Let's see his work the way it was meant to be seen.",
      },
      requiresTicket: true,
      price: "\u20AC25",
      expectedAttendance: 1200,
      recurring: true,
      recurrencePattern: "every_friday",
      openGalleries: ["gallery-of-honour", "night-watch-gallery", "17th-century"],
      closedGalleries: ["asian-pavilion"],
      hasBar: true,
      hasLiveMusic: true,
      source: "manual",
    },
  ],
  louvre: [
    {
      id: "louvre-nocturne",
      museumId: "louvre",
      title: "Nocturne du Louvre",
      subtitle: "Wednesday & Friday late nights — the museum nearly to yourself",
      type: "after_hours",
      status: "active",
      date: "2026-02-13",
      schedule: { doorsOpen: "18:00", eventStart: "18:00", eventEnd: "21:45", lastEntry: "21:00" },
      theme: null,
      requiresTicket: false,
      price: null,
      expectedAttendance: 2000,
      recurring: true,
      recurrencePattern: "wednesday_friday",
      openGalleries: ["denon-wing", "sully-wing", "richelieu-wing"],
      closedGalleries: [],
      hasBar: false,
      hasLiveMusic: false,
      source: "manual",
    },
  ],
};

/**
 * Detect if a museum currently has an active event.
 */
export function detectActiveEvent(
  museumId: string,
  nowOverride?: Date,
): MuseumEvent | null {
  const events = MUSEUM_EVENTS[museumId];
  if (!events) return null;

  const now = nowOverride || new Date();
  const todayISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  for (const event of events) {
    // Check date match (for recurring events, also check pattern)
    let dateMatch = event.date === todayISO;
    if (!dateMatch && event.recurring && event.recurrencePattern) {
      dateMatch = matchesRecurrencePattern(now, event.recurrencePattern);
    }
    if (!dateMatch) continue;

    // Check time: we consider the event active from doorsOpen to eventEnd
    const doorsMinutes = parseTimeStr(event.schedule.doorsOpen);
    const endMinutes = parseTimeStr(event.schedule.eventEnd);
    if (currentMinutes >= doorsMinutes && currentMinutes <= endMinutes) {
      return { ...event, status: "active" };
    }

    // Also detect "upcoming today" (within 2 hours before doors)
    if (currentMinutes >= doorsMinutes - 120 && currentMinutes < doorsMinutes) {
      return { ...event, status: "upcoming" };
    }
  }

  return null;
}

/**
 * Get all events for a museum on a specific date.
 */
export function getEventsForDate(
  museumId: string,
  date: Date,
  /** In production, only verified events should be shown to users. */
  includeUnverified = false,
): MuseumEvent[] {
  const events = MUSEUM_EVENTS[museumId];
  if (!events) return [];

  const isoDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

  return events.filter(e => {
    // ⚠️  TRUST GATE: manual/placeholder events are excluded by default.
    // Only pass includeUnverified=true in dev/testing.
    if (!includeUnverified && e.source === "manual") return false;

    if (e.date === isoDate) return true;
    if (e.recurring && e.recurrencePattern) {
      return matchesRecurrencePattern(date, e.recurrencePattern);
    }
    return false;
  });
}

function matchesRecurrencePattern(date: Date, pattern: string): boolean {
  const dayOfWeek = date.getDay(); // 0=Sun
  const dayOfMonth = date.getDate();
  const weekOfMonth = Math.ceil(dayOfMonth / 7);

  switch (pattern) {
    case "every_friday": return dayOfWeek === 5;
    case "every_saturday": return dayOfWeek === 6;
    case "first_friday": return dayOfWeek === 5 && weekOfMonth === 1;
    case "first_saturday": return dayOfWeek === 6 && weekOfMonth === 1;
    case "second_thursday": return dayOfWeek === 4 && weekOfMonth === 2;
    case "third_thursday": return dayOfWeek === 4 && weekOfMonth === 3;
    case "last_friday": {
      const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
      return dayOfWeek === 5 && dayOfMonth > lastDay - 7;
    }
    case "wednesday_friday": return dayOfWeek === 3 || dayOfWeek === 5;
    default: return false;
  }
}

function parseTimeStr(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
}

// =============================================================================
// 2. ATMOSPHERE ENGINE — Time-of-day voice & narration adaptation
// =============================================================================

export type TimeOfDay = "morning" | "afternoon" | "golden_hour" | "evening" | "night";
export type AtmosphereLevel = "daytime" | "twilight" | "after_dark" | "late_night";

export interface AtmosphereSettings {
  timeOfDay: TimeOfDay;
  level: AtmosphereLevel;
  /** Voice modifications — applied on top of the guide character's defaults */
  voiceOverrides: Partial<SSMLStyleConfig>;
  /** Narration tone directives for the LLM */
  narrationDirectives: string[];
  /** Additional SSML elements to inject (e.g., longer pauses) */
  ssmlInjections: string[];
  /** Whether to dim the UI (dark palette) */
  dimUI: boolean;
  /** Music/ambient sound suggestion */
  ambientSuggestion: string | null;
}

/**
 * Determine the current atmosphere based on time of day and event context.
 */
export function getAtmosphere(
  nowOverride?: Date,
  activeEvent?: MuseumEvent | null,
): AtmosphereSettings {
  const now = nowOverride || new Date();
  const hour = now.getHours();
  const minutes = now.getMinutes();
  const decimalHour = hour + minutes / 60;

  // Determine base time of day
  let timeOfDay: TimeOfDay;
  if (decimalHour < 12) timeOfDay = "morning";
  else if (decimalHour < 16) timeOfDay = "afternoon";
  else if (decimalHour < 18.5) timeOfDay = "golden_hour";
  else if (decimalHour < 21) timeOfDay = "evening";
  else timeOfDay = "night";

  // Determine atmosphere level
  let level: AtmosphereLevel;
  if (decimalHour < 17) level = "daytime";
  else if (decimalHour < 19) level = "twilight";
  else if (decimalHour < 22) level = "after_dark";
  else level = "late_night";

  // If event is active, override to at least twilight
  if (activeEvent?.status === "active") {
    if (level === "daytime") level = "twilight";
  }

  // Build voice overrides based on atmosphere
  const voiceOverrides: Partial<SSMLStyleConfig> = {};
  const narrationDirectives: string[] = [];
  const ssmlInjections: string[] = [];
  let ambientSuggestion: string | null = null;

  switch (level) {
    case "daytime":
      // No special overrides
      break;

    case "twilight":
      voiceOverrides.rate = 0.90;
      voiceOverrides.volume = "medium";
      voiceOverrides.pauseMultiplier = 1.3;
      narrationDirectives.push(
        "The museum is quieter now. Slow down slightly.",
        "Use warmer, more intimate language — 'Notice how the light catches...' rather than 'This painting shows...'",
      );
      break;

    case "after_dark":
      voiceOverrides.rate = 0.82;
      voiceOverrides.pitch = "-2%";
      voiceOverrides.volume = "soft";
      voiceOverrides.pauseMultiplier = 1.6;
      voiceOverrides.addContemplativePauses = true;
      narrationDirectives.push(
        "It's evening. The galleries are intimate and quiet. Speak softly, like sharing a secret.",
        "Use sensory language — shadows, warmth, texture, whispers.",
        "Longer pauses between thoughts. Let silence do some of the work.",
        "Address the visitor as if you're old friends at a private viewing.",
      );
      ssmlInjections.push(
        '<break time="800ms"/>',
        '<prosody rate="slow" volume="soft">',
      );
      ambientSuggestion = "Soft ambient / lo-fi jazz in background galleries";
      break;

    case "late_night":
      voiceOverrides.rate = 0.78;
      voiceOverrides.pitch = "-3%";
      voiceOverrides.volume = "soft";
      voiceOverrides.pauseMultiplier = 1.8;
      voiceOverrides.addContemplativePauses = true;
      narrationDirectives.push(
        "It's late. The museum is almost empty. Speak barely above a whisper.",
        "This is a rare moment — almost alone with the art. Make it feel precious.",
        "Let the artwork breathe. Long, unhurried pauses between observations.",
        "Reflective, almost meditative. 'Stand here with me for a moment...'",
      );
      ssmlInjections.push(
        '<break time="1200ms"/>',
        '<prosody rate="x-slow" volume="soft">',
      );
      ambientSuggestion = "Near-silence with very gentle ambient tones";
      break;
  }

  // Event-specific atmosphere enhancements
  if (activeEvent) {
    if (activeEvent.hasBar) {
      narrationDirectives.push("The mood is relaxed and social. A bit more casual, a bit more playful.");
    }
    if (activeEvent.hasLiveMusic) {
      narrationDirectives.push("There's live music in the background. Acknowledge it: 'Can you hear that? Perfect soundtrack for this piece.'");
      ambientSuggestion = "Live music in nearby gallery";
    }
    if (activeEvent.theme) {
      narrationDirectives.push(
        `Tonight's theme is "${activeEvent.theme.title}". Thread this through every observation.`,
        `Narrative thread: ${activeEvent.theme.narrativeThread}`,
      );
    }
  }

  return {
    timeOfDay,
    level,
    voiceOverrides,
    narrationDirectives,
    ssmlInjections,
    dimUI: level !== "daytime",
    ambientSuggestion,
  };
}

/**
 * Get the recommended guide character for an after-dark event.
 * Evening events favor the warm/storyteller voices over enthusiastic.
 */
export function getAfterDarkGuideRecommendation(
  event: MuseumEvent | null,
  atmosphere: AtmosphereSettings,
): {
  recommended: GuideCharacter;
  reason: string;
  alternates: GuideCharacter[];
} {
  if (atmosphere.level === "daytime") {
    return {
      recommended: "warm",
      reason: "Daytime — default character selection",
      alternates: ["storyteller", "professional", "enthusiastic"],
    };
  }

  if (event?.type === "gala" || event?.type === "themed_night") {
    return {
      recommended: "storyteller",
      reason: `Themed evening ("${event.theme?.title || event.title}") — storyteller brings emotional depth and drama.`,
      alternates: ["warm", "professional"],
    };
  }

  if (event?.type === "artist_talk") {
    return {
      recommended: "professional",
      reason: "Artist/curator talk context — professional voice adds authority and gravitas.",
      alternates: ["warm", "storyteller"],
    };
  }

  if (atmosphere.level === "late_night") {
    return {
      recommended: "warm",
      reason: "Late night — calm reflective voice for intimate, near-empty galleries.",
      alternates: ["storyteller"],
    };
  }

  // Default evening
  return {
    recommended: "warm",
    reason: "Evening atmosphere — warm, intimate delivery suits quieter galleries.",
    alternates: ["storyteller", "professional"],
  };
}

// =============================================================================
// 3. THEMED CONTENT OVERLAY
// =============================================================================

export interface ThemedStop {
  /** Original artwork ID from the event's curated list */
  artworkId: string;
  /** Position in the themed route (1-based) */
  order: number;
  /** Themed narration hook (connects to the event theme) */
  themedHook: string;
  /** How this work connects to the theme */
  themeConnection: string;
  /** Transition to next stop */
  transitionToNext: string | null;
}

export interface ThemedOverlay {
  eventId: string;
  theme: EventTheme;
  /** Themed stops in curated order */
  stops: ThemedStop[];
  /** Opening narration for the themed tour */
  openingNarration: string;
  /** Closing narration */
  closingNarration: string;
  /** Estimated duration in minutes */
  estimatedMinutes: number;
}

/**
 * Build a themed content overlay for an event.
 * This generates the narrative thread connecting curated artworks.
 */
export function buildThemedOverlay(event: MuseumEvent): ThemedOverlay | null {
  if (!event.theme) return null;

  const theme = event.theme;
  const stops: ThemedStop[] = theme.curatedArtworkIds.map((id, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === theme.curatedArtworkIds.length - 1;

    return {
      artworkId: id,
      order: idx + 1,
      themedHook: generateThemedHook(theme, idx, theme.curatedArtworkIds.length),
      themeConnection: generateThemeConnection(theme, idx),
      transitionToNext: isLast ? null : generateTransition(theme, idx),
    };
  });

  return {
    eventId: event.id,
    theme,
    stops,
    openingNarration: generateOpeningNarration(event),
    closingNarration: generateClosingNarration(event),
    estimatedMinutes: Math.ceil(stops.length * 5.5), // ~5.5 min per stop for evening pace
  };
}

function generateThemedHook(theme: EventTheme, index: number, total: number): string {
  const phase = index / Math.max(total - 1, 1);
  if (phase < 0.25) {
    return `Tonight's journey begins here... Let me show you what "${theme.title}" really means.`;
  } else if (phase < 0.5) {
    return `Now the story deepens. This is where "${theme.title}" takes an unexpected turn.`;
  } else if (phase < 0.75) {
    return `We're at the heart of tonight's theme now. Feel the weight of what you're seeing.`;
  } else {
    return `As our evening draws to a close, this is what I want you to carry with you.`;
  }
}

function generateThemeConnection(theme: EventTheme, index: number): string {
  const keyword = theme.keywords[index % theme.keywords.length] || theme.keywords[0];
  return `This work speaks directly to ${keyword} — one of tonight's central threads.`;
}

function generateTransition(theme: EventTheme, index: number): string {
  const transitions = [
    "Come with me... the next one will change how you see what you just saw.",
    "Now hold that feeling... because where we're going next will deepen it.",
    "That was beautiful. But what's waiting around the corner? Even more so.",
    "Let's keep walking. The story isn't done.",
    "Take a breath. Then follow me.",
    "Ready? The next stop is one visitors often find especially compelling at night.",
  ];
  return transitions[index % transitions.length];
}

function generateOpeningNarration(event: MuseumEvent): string {
  if (event.theme) {
    return [
      `Welcome to tonight's "${event.theme.title}" experience.`,
      event.theme.narrativeThread,
      `I've chosen ${event.theme.curatedArtworkIds.length} works to tell this story.`,
      `The galleries are quieter now. Fewer crowds, longer shadows, more room to breathe.`,
      `Let's begin.`,
    ].join(" ");
  }
  return [
    `Good evening. The museum feels different at night, doesn't it?`,
    `The crowds have thinned. The light is softer. The art seems more... present.`,
    `Let me be your guide through these quieter galleries tonight.`,
  ].join(" ");
}

function generateClosingNarration(event: MuseumEvent): string {
  if (event.theme) {
    return [
      `What we've really seen tonight, through the lens of "${event.theme.title}", is something timeless.`,
      `These works span centuries, but the emotions they hold? Those haven't changed at all.`,
      `Take this feeling with you tonight. It's yours to keep.`,
      `Thank you for walking with me through these quieter galleries. This has been special.`,
    ].join(" ");
  }
  return [
    `The museum will close soon, but what you've seen tonight will stay.`,
    `There's something about seeing art at this hour — it feels more honest, more intimate.`,
    `Thank you for spending your evening here. It meant something to me too.`,
  ].join(" ");
}

// =============================================================================
// 4. SOCIAL PULSE — Anonymous event-attendee favorites & crowd flow
// =============================================================================

export interface SocialPulseEntry {
  /** Artwork/stop ID */
  stopId: string;
  /** Number of "loves" from event attendees */
  loveCount: number;
  /** Anonymous reactions */
  reactions: Array<{
    type: "love" | "moved" | "surprised" | "inspired";
    count: number;
  }>;
  /** Current crowd density at this stop */
  crowdLevel: "empty" | "few_people" | "moderate" | "busy";
  /** Last updated timestamp */
  lastUpdated: number;
}

export interface SocialPulseState {
  eventId: string;
  /** Total attendees currently using the app */
  activeAttendees: number;
  /** Per-stop social data */
  stops: Map<string, SocialPulseEntry>;
  /** Top trending stops right now */
  trending: string[];
  /** Anonymous quotes from attendees */
  attendeeQuotes: Array<{
    stopId: string;
    quote: string;
    timestamp: number;
  }>;
}

// In-memory social pulse store (would be Redis/WebSocket in production)
const _pulseStore: Map<string, SocialPulseState> = new Map();

/**
 * Get the current social pulse for an event.
 */
export function getSocialPulse(eventId: string): SocialPulseState {
  if (!_pulseStore.has(eventId)) {
    _pulseStore.set(eventId, {
      eventId,
      activeAttendees: 0,
      stops: new Map(),
      trending: [],
      attendeeQuotes: [],
    });
  }
  return _pulseStore.get(eventId)!;
}

/**
 * Record a "love" reaction from an attendee.
 */
export function recordReaction(
  eventId: string,
  stopId: string,
  reactionType: "love" | "moved" | "surprised" | "inspired",
): SocialPulseEntry {
  const pulse = getSocialPulse(eventId);

  if (!pulse.stops.has(stopId)) {
    pulse.stops.set(stopId, {
      stopId,
      loveCount: 0,
      reactions: [
        { type: "love", count: 0 },
        { type: "moved", count: 0 },
        { type: "surprised", count: 0 },
        { type: "inspired", count: 0 },
      ],
      crowdLevel: "few_people",
      lastUpdated: Date.now(),
    });
  }

  const entry = pulse.stops.get(stopId)!;
  const reaction = entry.reactions.find(r => r.type === reactionType);
  if (reaction) reaction.count++;
  if (reactionType === "love") entry.loveCount++;
  entry.lastUpdated = Date.now();

  // Update trending (top 5 by total reactions)
  const allStops = Array.from(pulse.stops.entries())
    .map(([id, e]) => ({
      id,
      total: e.reactions.reduce((sum, r) => sum + r.count, 0),
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)
    .map(s => s.id);
  pulse.trending = allStops;

  return entry;
}

/**
 * Submit an anonymous attendee quote.
 */
export function submitAttendeeQuote(
  eventId: string,
  stopId: string,
  quote: string,
): void {
  const pulse = getSocialPulse(eventId);
  pulse.attendeeQuotes.push({
    stopId,
    quote: quote.slice(0, 200), // limit length
    timestamp: Date.now(),
  });
  // Keep only last 50 quotes
  if (pulse.attendeeQuotes.length > 50) {
    pulse.attendeeQuotes = pulse.attendeeQuotes.slice(-50);
  }
}

/**
 * Update crowd level at a stop (from proximity/check-in data).
 */
export function updateCrowdLevel(
  eventId: string,
  stopId: string,
  level: SocialPulseEntry["crowdLevel"],
): void {
  const pulse = getSocialPulse(eventId);
  if (!pulse.stops.has(stopId)) return;
  const entry = pulse.stops.get(stopId)!;
  entry.crowdLevel = level;
  entry.lastUpdated = Date.now();
}

/**
 * Join an event (increment active attendee count).
 */
export function joinEvent(eventId: string): number {
  const pulse = getSocialPulse(eventId);
  pulse.activeAttendees++;
  return pulse.activeAttendees;
}

/**
 * Leave an event (decrement active attendee count).
 */
export function leaveEvent(eventId: string): number {
  const pulse = getSocialPulse(eventId);
  pulse.activeAttendees = Math.max(0, pulse.activeAttendees - 1);
  return pulse.activeAttendees;
}

// =============================================================================
// 5. AFTER-DARK SESSION — Full orchestrated experience
// =============================================================================

export interface AfterDarkSession {
  /** Whether after-dark mode is active */
  active: boolean;
  /** Detected or selected event */
  event: MuseumEvent | null;
  /** Current atmosphere settings */
  atmosphere: AtmosphereSettings;
  /** Themed overlay (if event has a theme) */
  themedOverlay: ThemedOverlay | null;
  /** Recommended guide character */
  guideRecommendation: {
    recommended: GuideCharacter;
    reason: string;
    alternates: GuideCharacter[];
  };
  /** Social pulse event ID */
  socialPulseEventId: string | null;
  /** Whether the UI should be in dark/dim mode */
  dimUI: boolean;
  /** Opening narration for the session */
  openingNarration: string;
  /** Hours remaining in the event */
  hoursRemaining: number;
  /** Galleries available */
  openGalleries: string[];
  /** Galleries closed */
  closedGalleries: string[];
}

/**
 * Create a full after-dark session, orchestrating all subsystems.
 */
export function createAfterDarkSession(
  museumId: string,
  nowOverride?: Date,
): AfterDarkSession {
  const now = nowOverride || new Date();
  const event = detectActiveEvent(museumId, now);
  const atmosphere = getAtmosphere(now, event);
  const guideRecommendation = getAfterDarkGuideRecommendation(event, atmosphere);
  const themedOverlay = event ? buildThemedOverlay(event) : null;

  // Calculate hours remaining
  let hoursRemaining = 0;
  if (event?.status === "active") {
    const endMinutes = parseTimeStr(event.schedule.eventEnd);
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    hoursRemaining = Math.max(0, (endMinutes - currentMinutes) / 60);
  }

  const active = atmosphere.level !== "daytime" || event !== null;

  // Build opening narration
  let openingNarration: string;
  if (event && themedOverlay) {
    openingNarration = themedOverlay.openingNarration;
  } else if (event) {
    openingNarration = generateOpeningNarration(event);
  } else if (atmosphere.level === "after_dark" || atmosphere.level === "late_night") {
    openingNarration = "Good evening. The museum feels different at night, doesn't it? The crowds have thinned. The light is softer. Let me be your guide through these quieter galleries tonight.";
  } else {
    openingNarration = "";
  }

  return {
    active,
    event,
    atmosphere,
    themedOverlay,
    guideRecommendation,
    socialPulseEventId: event?.id || null,
    dimUI: atmosphere.dimUI,
    openingNarration,
    hoursRemaining: Math.round(hoursRemaining * 10) / 10,
    openGalleries: event?.openGalleries || [],
    closedGalleries: event?.closedGalleries || [],
  };
}

/**
 * Reset the social pulse store (for testing).
 */
export function _resetAfterDarkStore(): void {
  _pulseStore.clear();
}
