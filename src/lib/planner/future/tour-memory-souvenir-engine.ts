/**
 * =============================================================================
 * AGENT D32: TOUR MEMORY & SOUVENIR ENGINE
 * =============================================================================
 *
 * Transforms the ephemeral tour experience into lasting personal artifacts
 * that visitors treasure and share.
 *
 * FOUR SUBSYSTEMS:
 *   1. PERSONAL TOUR JOURNAL GENERATOR — Digital journal of the visit
 *   2. HIGHLIGHT REEL CREATOR          — Top moments, social cards, audio clip
 *   3. LEARNING PATH CONTINUATOR       — Books, docs, playlists, next museums
 *   4. RETURN VISIT INCENTIVIZER       — Missed exhibits, seasonal alerts, anniversaries
 *
 * HARD FAIL:
 *   - Including PII in any shareable content
 *   - Generating a journal for a visitor who opted out of data collection
 *
 * =============================================================================
 */

// =============================================================================
// 1. TYPES
// =============================================================================

/** Visitor consent/privacy settings */
export interface VisitorPrivacySettings {
  /** Has the visitor consented to data collection? */
  dataCollectionConsent: boolean;
  /** Can we store tour history for return visits? */
  tourHistoryConsent: boolean;
  /** Can we generate shareable content? */
  shareableContentConsent: boolean;
  /** Can we send follow-up notifications? */
  notificationConsent: boolean;
}

/** PII fields that must NEVER appear in shareable content */
export type PIIFieldType =
  | "email"
  | "phone"
  | "full_name"
  | "address"
  | "credit_card"
  | "ssn"
  | "ip_address"
  | "device_id"
  | "location_precise"  // GPS lat/lng
  | "date_of_birth"
  | "photo_face";        // Recognizable facial photo

/** A completed stop in the visitor's tour */
export interface VisitedStop {
  stopId: string;
  title: string;
  artist?: string;
  /** Time spent at this stop in seconds */
  dwellTimeSeconds: number;
  /** Emotional engagement score 0-1 */
  engagementScore: number;
  /** Questions asked at this stop */
  questionsAsked: string[];
  /** Topics/themes encountered */
  themes: string[];
  /** Did the visitor scan an exhibit here? */
  didScan: boolean;
  /** Image URL for the exhibit (museum-provided, rights-cleared) */
  imageUrl?: string;
  /** Brief description for journal */
  description?: string;
}

/** Tour session data (NO PII) */
export interface TourSession {
  /** Anonymous session ID */
  sessionId: string;
  /** Museum name */
  museumName: string;
  /** Museum city */
  museumCity: string;
  /** Tour date (ISO string) */
  tourDate: string;
  /** Total duration in minutes */
  totalDurationMinutes: number;
  /** Stops visited */
  stops: VisitedStop[];
  /** Overall themes of interest */
  topThemes: string[];
  /** Tour language */
  language: string;
  /** Privacy settings */
  privacy: VisitorPrivacySettings;
  /** Collection coverage percentage */
  collectionCoveragePct: number;
  /** Visitor display name (optional, visitor-chosen, may be pseudonym) */
  displayName?: string;
}

// ── JOURNAL TYPES ───────────────────────────────────────────────────────────

export interface TourJournal {
  title: string;
  openingNarrative: string;
  entries: JournalEntry[];
  closingReflection: string;
  stats: JournalStats;
  generatedAt: string;
}

export interface JournalEntry {
  stopTitle: string;
  artist?: string;
  timeSpent: string;       // Human-readable: "8 minutes"
  narrative: string;       // Personalized observation
  questionsAsked: string[];
  themes: string[];
  imageUrl?: string;
}

export interface JournalStats {
  totalStops: number;
  totalMinutes: number;
  totalQuestions: number;
  topTheme: string;
  longestDwell: string;    // Stop title with longest dwell
}

// ── HIGHLIGHT TYPES ─────────────────────────────────────────────────────────

export interface HighlightReel {
  moments: HighlightMoment[];
  audioHighlightScript: string;
  socialCards: SocialCard[];
}

export interface HighlightMoment {
  stopTitle: string;
  reason: "highest_dwell" | "emotional_peak" | "qa_interaction" | "scan_discovery";
  engagementScore: number;
  caption: string;
  imageUrl?: string;
}

export interface SocialCard {
  exhibitTitle: string;
  insightText: string;   // Visitor-safe insight (NO PII)
  imageUrl?: string;
  hashtags: string[];
  museumTag: string;
}

// ── LEARNING PATH TYPES ─────────────────────────────────────────────────────

export type ResourceType = "book" | "documentary" | "playlist" | "podcast" | "online_course" | "museum_visit";

export interface LearningResource {
  type: ResourceType;
  title: string;
  author?: string;
  description: string;
  relevanceReason: string;  // "You were fascinated by Impressionism"
}

export interface LearningPath {
  theme: string;
  resources: LearningResource[];
  nextMuseumSuggestions: MuseumSuggestion[];
}

export interface MuseumSuggestion {
  name: string;
  city: string;
  reason: string;
}

// ── RETURN VISIT TYPES ──────────────────────────────────────────────────────

export interface ReturnVisitIncentive {
  missedExhibits: MissedExhibit[];
  seasonalAlerts: SeasonalAlert[];
  anniversaryReminders: AnniversaryReminder[];
  coverageSummary: string;
}

export interface MissedExhibit {
  title: string;
  reason: string;  // "matches your interest in Impressionism"
}

export interface SeasonalAlert {
  title: string;
  description: string;
  dateRange: string;
}

export interface AnniversaryReminder {
  message: string;
  originalDate: string;
  yearsAgo: number;
}

// ── VALIDATION TYPES ────────────────────────────────────────────────────────

export interface SouvenirValidation {
  valid: boolean;
  errors: { code: string; message: string }[];
  warnings: { code: string; message: string }[];
}

// =============================================================================
// 2. PII DETECTION
// =============================================================================

/** PII detection patterns */
const PII_PATTERNS: { type: PIIFieldType; pattern: RegExp }[] = [
  { type: "email", pattern: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g },
  { type: "phone", pattern: /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g },
  { type: "credit_card", pattern: /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g },
  { type: "ssn", pattern: /\b\d{3}[-\s]?\d{2}[-\s]?\d{4}\b/g },
  { type: "ip_address", pattern: /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g },
  { type: "location_precise", pattern: /[-+]?\d{1,2}\.\d{4,},\s*[-+]?\d{1,3}\.\d{4,}/g },
  { type: "date_of_birth", pattern: /\b(born|DOB|date of birth|birthday)[:\s]+\d{1,2}[/\-]\d{1,2}[/\-]\d{2,4}\b/gi },
];

/**
 * Scan text for PII. Returns list of detected PII types.
 */
export function detectPII(text: string): PIIFieldType[] {
  const found: PIIFieldType[] = [];
  for (const { type, pattern } of PII_PATTERNS) {
    pattern.lastIndex = 0; // Reset regex state
    if (pattern.test(text)) {
      found.push(type);
    }
  }
  return found;
}

/**
 * Sanitize text by redacting detected PII.
 */
export function sanitizePII(text: string): string {
  let sanitized = text;
  for (const { type, pattern } of PII_PATTERNS) {
    pattern.lastIndex = 0;
    sanitized = sanitized.replace(pattern, `[REDACTED_${type.toUpperCase()}]`);
  }
  return sanitized;
}

// =============================================================================
// 3. PERSONAL TOUR JOURNAL GENERATOR
// =============================================================================

/**
 * Generate a personal tour journal from a completed session.
 * HARD FAIL: Must not generate if visitor opted out.
 */
export function generateTourJournal(session: TourSession): TourJournal | { error: string } {
  // ── HARD FAIL: Opt-out check ──
  if (!session.privacy.dataCollectionConsent) {
    return { error: "CONSENT_VIOLATION: Visitor opted out of data collection. Journal generation blocked." };
  }

  const stops = session.stops;
  if (stops.length === 0) {
    return { error: "NO_STOPS: No stops recorded in this session." };
  }

  // ── Opening narrative ──
  const firstStop = stops[0];
  const lastStop = stops[stops.length - 1];
  const topTheme = session.topThemes[0] || "art";
  const openingNarrative = generateOpeningNarrative(
    session.museumName, firstStop.title, lastStop.title, topTheme, session.totalDurationMinutes,
  );

  // ── Journal entries ──
  const entries: JournalEntry[] = stops.map(stop => ({
    stopTitle: stop.title,
    artist: stop.artist,
    timeSpent: formatDuration(stop.dwellTimeSeconds),
    narrative: generateStopNarrative(stop, session.topThemes),
    questionsAsked: stop.questionsAsked,
    themes: stop.themes,
    imageUrl: stop.imageUrl,
  }));

  // ── Closing reflection ──
  const closingReflection = generateClosingReflection(session);

  // ── Stats ──
  const totalQuestions = stops.reduce((sum, s) => sum + s.questionsAsked.length, 0);
  const longestDwellStop = stops.reduce((max, s) => s.dwellTimeSeconds > max.dwellTimeSeconds ? s : max, stops[0]);

  const stats: JournalStats = {
    totalStops: stops.length,
    totalMinutes: session.totalDurationMinutes,
    totalQuestions,
    topTheme,
    longestDwell: longestDwellStop.title,
  };

  return {
    title: `Your Journey Through ${session.museumName}`,
    openingNarrative,
    entries,
    closingReflection,
    stats,
    generatedAt: new Date().toISOString(),
  };
}

function generateOpeningNarrative(
  museum: string, firstStop: string, lastStop: string, theme: string, minutes: number,
): string {
  return `Your journey through ${museum} began with ${firstStop} and, over the course of ${minutes} minutes, `
    + `unfolded into a personal exploration of ${theme}. `
    + `By the time you reached ${lastStop}, something had shifted — a new way of seeing, perhaps, `
    + `or a quiet connection you didn't expect.`;
}

function generateStopNarrative(stop: VisitedStop, topThemes: string[]): string {
  const timeStr = formatDuration(stop.dwellTimeSeconds);
  const parts: string[] = [];

  if (stop.engagementScore >= 0.8) {
    parts.push(`You spent ${timeStr} here, clearly captivated.`);
  } else if (stop.engagementScore >= 0.5) {
    parts.push(`You paused here for ${timeStr}, taking it in.`);
  } else {
    parts.push(`A brief visit of ${timeStr}.`);
  }

  if (stop.questionsAsked.length > 0) {
    parts.push(`You asked ${stop.questionsAsked.length} question${stop.questionsAsked.length > 1 ? "s" : ""} — curiosity alive and well.`);
  }

  if (stop.didScan) {
    parts.push(`You scanned this exhibit, wanting to go deeper.`);
  }

  if (stop.themes.length > 0) {
    const sharedThemes = stop.themes.filter(t => topThemes.includes(t));
    if (sharedThemes.length > 0) {
      parts.push(`The thread of ${sharedThemes[0]} continued here.`);
    }
  }

  return parts.join(" ");
}

function generateClosingReflection(session: TourSession): string {
  const theme = session.topThemes[0] || "what you saw";
  return `After ${session.totalDurationMinutes} minutes and ${session.stops.length} stops, `
    + `your tour of ${session.museumName} comes to a close. `
    + `But the conversation with ${theme} doesn't have to end here. `
    + `The best museum visits change how we see the ordinary world outside.`;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} seconds`;
  const minutes = Math.round(seconds / 60);
  return `${minutes} minute${minutes !== 1 ? "s" : ""}`;
}

// =============================================================================
// 4. HIGHLIGHT REEL CREATOR
// =============================================================================

/**
 * Select the top 3-5 most-engaged moments from the tour.
 */
export function selectHighlightMoments(stops: VisitedStop[], count: number = 5): HighlightMoment[] {
  // Score each stop
  const scored = stops.map(stop => {
    let score = stop.engagementScore * 10;
    // Bonus for dwell time
    if (stop.dwellTimeSeconds > 300) score += 3;
    else if (stop.dwellTimeSeconds > 180) score += 2;
    // Bonus for Q&A
    if (stop.questionsAsked.length > 0) score += 2 * stop.questionsAsked.length;
    // Bonus for scanning
    if (stop.didScan) score += 2;

    let reason: HighlightMoment["reason"] = "emotional_peak";
    if (stop.questionsAsked.length > 0) reason = "qa_interaction";
    else if (stop.didScan) reason = "scan_discovery";
    else if (stop.dwellTimeSeconds >= 300) reason = "highest_dwell";

    return { stop, score, reason };
  });

  // Sort by score descending, take top N
  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, Math.min(count, 5));

  return top.map(({ stop, reason }) => ({
    stopTitle: stop.title,
    reason,
    engagementScore: stop.engagementScore,
    caption: generateHighlightCaption(stop, reason),
    imageUrl: stop.imageUrl,
  }));
}

function generateHighlightCaption(stop: VisitedStop, reason: HighlightMoment["reason"]): string {
  switch (reason) {
    case "highest_dwell":
      return `You couldn't look away from ${stop.title}. ${formatDuration(stop.dwellTimeSeconds)} of quiet contemplation.`;
    case "emotional_peak":
      return `Something about ${stop.title} resonated deeply.`;
    case "qa_interaction":
      return `${stop.title} sparked your curiosity — you had questions, and the guide had stories.`;
    case "scan_discovery":
      return `You wanted to know more about ${stop.title} — so you went deeper.`;
  }
}

/**
 * Generate social media cards (PII-free).
 */
export function generateSocialCards(
  moments: HighlightMoment[],
  museumName: string,
): SocialCard[] {
  const museumTag = `@${museumName.replace(/[^a-zA-Z0-9]/g, "")}`;

  return moments.map(m => ({
    exhibitTitle: m.stopTitle,
    insightText: m.caption,
    imageUrl: m.imageUrl,
    hashtags: ["#MuseStream", "#MuseumMoments", `#${museumName.replace(/\s+/g, "")}`],
    museumTag,
  }));
}

/**
 * Generate a 60-second "best of" narration script.
 */
export function generateAudioHighlightScript(
  moments: HighlightMoment[],
  museumName: string,
): string {
  const lines: string[] = [];
  lines.push(`Here are the moments that defined your visit to ${museumName}.`);
  lines.push("");

  for (const m of moments.slice(0, 4)) {
    lines.push(m.caption);
    lines.push("");
  }

  lines.push(`These are the moments that stay with you. Until next time.`);
  return lines.join("\n");
}

/**
 * Create a complete highlight reel.
 */
export function createHighlightReel(session: TourSession): HighlightReel | { error: string } {
  if (!session.privacy.dataCollectionConsent) {
    return { error: "CONSENT_VIOLATION: Visitor opted out of data collection." };
  }

  const moments = selectHighlightMoments(session.stops);
  const socialCards = session.privacy.shareableContentConsent
    ? generateSocialCards(moments, session.museumName)
    : [];
  const audioHighlightScript = generateAudioHighlightScript(moments, session.museumName);

  return { moments, socialCards, audioHighlightScript };
}

// =============================================================================
// 5. LEARNING PATH CONTINUATOR
// =============================================================================

/** Curated resource database by theme */
const LEARNING_RESOURCES: Record<string, LearningResource[]> = {
  "Impressionism": [
    { type: "book", title: "The Judgment of Paris", author: "Ross King", description: "The story behind the rise of Impressionism and the artists who changed art forever.", relevanceReason: "You were fascinated by Impressionism" },
    { type: "book", title: "Monet and His Muse", author: "Erin Hanson", description: "Explores the landscapes and light that inspired Monet's greatest works.", relevanceReason: "Your time with Monet's works was a highlight" },
    { type: "documentary", title: "The Impressionists (BBC)", description: "A dramatized telling of the Impressionist movement through the eyes of Monet.", relevanceReason: "Brings the movement to life beyond the canvas" },
    { type: "documentary", title: "Painting the Modern Garden: Monet to Matisse", description: "Explores how gardens became a canvas for modern artists.", relevanceReason: "Connects the natural world to the art you loved" },
    { type: "playlist", title: "Debussy: Clair de Lune & Impressionist Piano", description: "Musical Impressionism — the auditory cousin of what you saw today.", relevanceReason: "The same movement expressed through sound" },
  ],
  "Renaissance": [
    { type: "book", title: "The Lives of the Artists", author: "Giorgio Vasari", description: "The original source for Renaissance artist biographies, written in 1550.", relevanceReason: "You showed interest in Renaissance masters" },
    { type: "book", title: "Leonardo da Vinci", author: "Walter Isaacson", description: "A sweeping biography of the ultimate Renaissance mind.", relevanceReason: "Leonardo's work caught your attention" },
    { type: "documentary", title: "The Private Life of a Masterpiece (BBC)", description: "Deep dives into individual famous works.", relevanceReason: "For when you want to revisit one piece at a time" },
    { type: "podcast", title: "ArtCurious", description: "Surprising stories behind famous artworks.", relevanceReason: "For the curious mind that wants more" },
  ],
  "Modern Art": [
    { type: "book", title: "The $12 Million Stuffed Shark", author: "Don Thompson", description: "The curious economics of contemporary art.", relevanceReason: "You engaged with modern and contemporary works" },
    { type: "documentary", title: "Exit Through the Gift Shop", description: "Banksy's film about street art and authenticity.", relevanceReason: "Challenges assumptions about what art is" },
    { type: "online_course", title: "MoMA: What Is Contemporary Art?", description: "Free course from the Museum of Modern Art.", relevanceReason: "Deepen your understanding of the art you saw" },
  ],
  "Ancient History": [
    { type: "book", title: "The History of Ancient Egypt", author: "Bob Brier", description: "Comprehensive guide to Egypt's ancient civilization.", relevanceReason: "You were drawn to ancient artifacts" },
    { type: "documentary", title: "Civilizations (BBC/PBS)", description: "A global survey of how humans have created art across millennia.", relevanceReason: "Broadens the story of what you saw today" },
  ],
};

/** Museum recommendations by theme */
const MUSEUM_SUGGESTIONS: Record<string, MuseumSuggestion[]> = {
  "Impressionism": [
    { name: "Musée d'Orsay", city: "Paris", reason: "The world's greatest collection of Impressionist paintings" },
    { name: "Musée Marmottan Monet", city: "Paris", reason: "Dedicated to Claude Monet's work" },
    { name: "Art Institute of Chicago", city: "Chicago", reason: "Exceptional Impressionist collection including Seurat's Grande Jatte" },
  ],
  "Renaissance": [
    { name: "Uffizi Gallery", city: "Florence", reason: "The birthplace of the Renaissance in one building" },
    { name: "Vatican Museums", city: "Vatican City", reason: "The Sistine Chapel and Raphael's rooms" },
    { name: "National Gallery", city: "London", reason: "Outstanding Renaissance collection, free entry" },
  ],
  "Modern Art": [
    { name: "Museum of Modern Art (MoMA)", city: "New York", reason: "The definitive modern art collection" },
    { name: "Tate Modern", city: "London", reason: "Stunning modern and contemporary art in a former power station" },
    { name: "Centre Pompidou", city: "Paris", reason: "Europe's largest collection of modern art" },
  ],
  "Ancient History": [
    { name: "British Museum", city: "London", reason: "The Rosetta Stone, Parthenon sculptures, and more" },
    { name: "Egyptian Museum", city: "Cairo", reason: "Tutankhamun's treasures and thousands of artifacts" },
    { name: "National Archaeological Museum", city: "Athens", reason: "The finest collection of ancient Greek art" },
  ],
};

/**
 * Generate a learning path based on the visitor's interests.
 */
export function generateLearningPath(session: TourSession): LearningPath[] {
  const paths: LearningPath[] = [];

  for (const theme of session.topThemes) {
    const resources = LEARNING_RESOURCES[theme] || [];
    const museums = MUSEUM_SUGGESTIONS[theme] || [];

    if (resources.length > 0 || museums.length > 0) {
      paths.push({
        theme,
        resources: resources.slice(0, 6), // Max 6 resources per theme
        nextMuseumSuggestions: museums.slice(0, 3),
      });
    }
  }

  // If no themed resources, provide generic recommendations
  if (paths.length === 0) {
    paths.push({
      theme: "Art Exploration",
      resources: [
        { type: "book", title: "Ways of Seeing", author: "John Berger", description: "A classic on how we look at art.", relevanceReason: "A starting point for any art lover" },
        { type: "podcast", title: "The Lonely Palette", description: "One artwork per episode, deeply explored.", relevanceReason: "Perfect for continuing your museum experience" },
      ],
      nextMuseumSuggestions: [],
    });
  }

  return paths;
}

// =============================================================================
// 6. RETURN VISIT INCENTIVIZER
// =============================================================================

/**
 * Generate return visit incentives.
 */
export function generateReturnIncentives(
  session: TourSession,
  availableExhibits: { title: string; themes: string[] }[],
  upcomingExhibitions: { title: string; description: string; dateRange: string }[] = [],
  pastVisitDates: string[] = [],
): ReturnVisitIncentive {
  // ── Missed exhibits matching interests ──
  const visitedIds = new Set(session.stops.map(s => s.title));
  const missedExhibits: MissedExhibit[] = [];

  for (const exhibit of availableExhibits) {
    if (visitedIds.has(exhibit.title)) continue;
    const matchingThemes = exhibit.themes.filter(t => session.topThemes.includes(t));
    if (matchingThemes.length > 0) {
      missedExhibits.push({
        title: exhibit.title,
        reason: `matches your interest in ${matchingThemes[0]}`,
      });
    }
  }

  // ── Seasonal alerts ──
  const seasonalAlerts: SeasonalAlert[] = upcomingExhibitions.map(ex => ({
    title: ex.title,
    description: ex.description,
    dateRange: ex.dateRange,
  }));

  // ── Anniversary reminders ──
  const now = new Date();
  const anniversaryReminders: AnniversaryReminder[] = [];
  for (const dateStr of pastVisitDates) {
    const visitDate = new Date(dateStr);
    const yearsAgo = now.getFullYear() - visitDate.getFullYear();
    if (yearsAgo > 0 && visitDate.getMonth() === now.getMonth() && visitDate.getDate() === now.getDate()) {
      anniversaryReminders.push({
        message: `${yearsAgo} year${yearsAgo > 1 ? "s" : ""} ago today, you visited ${session.museumName}. Time for another visit?`,
        originalDate: dateStr,
        yearsAgo,
      });
    }
  }

  // ── Coverage summary ──
  const coverageSummary = `You covered ${session.collectionCoveragePct}% of the collection`
    + (missedExhibits.length > 0
      ? ` — here are ${Math.min(missedExhibits.length, 5)} things you missed that match your interests.`
      : `. Impressive! There's always more to discover on a return visit.`);

  return {
    missedExhibits: missedExhibits.slice(0, 10),
    seasonalAlerts: seasonalAlerts.slice(0, 5),
    anniversaryReminders,
    coverageSummary,
  };
}

// =============================================================================
// 7. HARD-FAIL VALIDATORS
// =============================================================================

/**
 * Validate all souvenir outputs against hard-fail conditions:
 *   1. No PII in any shareable content
 *   2. No journal/reel for opt-out visitors
 */
export function validateSouvenirOutput(
  session: TourSession,
  journal: TourJournal | { error: string } | null,
  reel: HighlightReel | { error: string } | null,
  learningPaths: LearningPath[] | null,
): SouvenirValidation {
  const errors: SouvenirValidation["errors"] = [];
  const warnings: SouvenirValidation["warnings"] = [];

  // ── HARD FAIL 1: PII in shareable content ──
  if (reel && !("error" in reel)) {
    for (const card of reel.socialCards) {
      const piiInInsight = detectPII(card.insightText);
      if (piiInInsight.length > 0) {
        errors.push({
          code: "PII_IN_SHAREABLE",
          message: `Social card for "${card.exhibitTitle}" contains PII: ${piiInInsight.join(", ")}`,
        });
      }
      const piiInTitle = detectPII(card.exhibitTitle);
      if (piiInTitle.length > 0) {
        errors.push({
          code: "PII_IN_SHAREABLE",
          message: `Social card title contains PII: ${piiInTitle.join(", ")}`,
        });
      }
    }

    // Check audio script
    const piiInAudio = detectPII(reel.audioHighlightScript);
    if (piiInAudio.length > 0) {
      errors.push({
        code: "PII_IN_SHAREABLE",
        message: `Audio highlight script contains PII: ${piiInAudio.join(", ")}`,
      });
    }
  }

  // Check journal narratives for PII
  if (journal && !("error" in journal)) {
    const allText = [
      journal.openingNarrative,
      journal.closingReflection,
      ...journal.entries.map(e => e.narrative),
    ].join(" ");
    const piiInJournal = detectPII(allText);
    if (piiInJournal.length > 0) {
      errors.push({
        code: "PII_IN_JOURNAL",
        message: `Journal contains PII: ${piiInJournal.join(", ")}`,
      });
    }
  }

  // ── HARD FAIL 2: Journal/reel for opt-out visitor ──
  if (!session.privacy.dataCollectionConsent) {
    if (journal && !("error" in journal)) {
      errors.push({
        code: "OPT_OUT_VIOLATION",
        message: "Journal generated for visitor who opted out of data collection.",
      });
    }
    if (reel && !("error" in reel)) {
      errors.push({
        code: "OPT_OUT_VIOLATION",
        message: "Highlight reel generated for visitor who opted out of data collection.",
      });
    }
  }

  // ── Shareable without consent ──
  if (!session.privacy.shareableContentConsent) {
    if (reel && !("error" in reel) && reel.socialCards.length > 0) {
      warnings.push({
        code: "SHARE_WITHOUT_CONSENT",
        message: "Social cards generated but visitor didn't consent to shareable content.",
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
