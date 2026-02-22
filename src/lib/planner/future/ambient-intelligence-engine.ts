/**
 * =============================================================================
 * AGENT D31: AMBIENT INTELLIGENCE & ENVIRONMENTAL INTEGRATION ENGINE
 * =============================================================================
 *
 * Makes narration responsive to what the visitor can actually see, hear, and
 * feel in real-time — not just GPS coordinates but environmental immersion.
 *
 * FOUR SUBSYSTEMS:
 *   1. VISUAL CONTEXT NARRATOR    — Lighting, spatial relationships, crowd
 *   2. TEMPORAL CONTEXT LAYER     — Time of day, season, historical dates
 *   3. ACOUSTIC ENVIRONMENT ADAPTER — Quiet/noisy/outdoor adjustments
 *   4. SPATIAL AWARENESS NARRATOR — Directions, proximity, viewing angles
 *
 * HARD FAIL:
 *   - Referencing visual elements not present at the current location
 *   - Indoor spatial directions at an outdoor site
 *
 * =============================================================================
 */

// =============================================================================
// 1. TYPES
// =============================================================================

/** Whether the site is indoor, outdoor, or mixed */
export type SiteType = "indoor" | "outdoor" | "mixed";

/** Lighting condition at the current location */
export type LightingCondition =
  | "bright_natural"   // Large windows, skylights, outdoor
  | "dim_natural"      // Overcast outdoor, deep galleries
  | "warm_artificial"  // Traditional gallery spots
  | "cool_artificial"  // Modern fluorescent/LED
  | "dramatic"         // Focused spotlighting, dark surrounds
  | "golden_hour"      // Sunset/sunrise outdoor
  | "night"            // Nighttime outdoor or very dark gallery
  | "mixed";           // Combination

/** Crowd level at the stop */
export type CrowdLevel = "empty" | "sparse" | "moderate" | "crowded" | "packed";

/** Time of day */
export type TimeOfDay = "early_morning" | "morning" | "midday" | "afternoon" | "golden_hour" | "evening" | "night";

/** Season */
export type Season = "spring" | "summer" | "autumn" | "winter";

/** Acoustic environment type */
export type AcousticEnvironment =
  | "silent"        // Near-silent gallery
  | "quiet"         // Soft footsteps, hushed voices
  | "moderate"      // Normal museum hum
  | "noisy"         // Crowded atrium, school groups
  | "loud_outdoor"  // Wind, traffic, open-air
  | "reverberant";  // High ceilings, echo chambers

/** Spatial direction types (some are indoor-only, some outdoor-only) */
export type SpatialDirection =
  | "look_up"
  | "look_down"
  | "turn_around"
  | "step_closer"
  | "step_back"
  | "look_left"
  | "look_right"
  | "look_ahead"
  | "look_at_ceiling"   // INDOOR ONLY
  | "look_at_dome"      // INDOOR ONLY
  | "look_at_floor"     // INDOOR ONLY
  | "look_at_wall"      // INDOOR ONLY
  | "look_at_sky"       // OUTDOOR ONLY
  | "look_at_horizon"   // OUTDOOR ONLY
  | "look_at_landscape" // OUTDOOR ONLY
  | "face_the_building" // OUTDOOR ONLY
  | "walk_around";      // BOTH

/** Indoor-only directions */
const INDOOR_ONLY_DIRECTIONS: SpatialDirection[] = [
  "look_at_ceiling", "look_at_dome", "look_at_floor", "look_at_wall",
];

/** Outdoor-only directions */
const OUTDOOR_ONLY_DIRECTIONS: SpatialDirection[] = [
  "look_at_sky", "look_at_horizon", "look_at_landscape", "face_the_building",
];

// ── CORE INTERFACES ─────────────────────────────────────────────────────────

export interface EnvironmentContext {
  siteType: SiteType;
  lighting: LightingCondition;
  crowdLevel: CrowdLevel;
  timeOfDay: TimeOfDay;
  season: Season;
  acoustics: AcousticEnvironment;
  /** Current date/time for historical date matching */
  currentDate: Date;
  /** Temperature in Celsius (for outdoor comfort references) */
  temperatureCelsius?: number;
  /** Is it raining/snowing? */
  weatherCondition?: "clear" | "cloudy" | "rain" | "snow" | "fog";
}

export interface StopFeatures {
  id: string;
  title: string;
  siteType: SiteType;
  /** Visual elements actually present at this stop */
  visualElements: VisualElement[];
  /** Spatial features of the stop */
  spatialFeatures: SpatialFeature[];
  /** Historical dates associated with this stop */
  historicalDates?: HistoricalDate[];
  /** Architectural features */
  architecturalFeatures?: string[];
  /** Materials visible (gold leaf, marble, fresco, etc.) */
  visibleMaterials?: string[];
}

export interface VisualElement {
  type: "painting" | "sculpture" | "artifact" | "architecture" | "landscape" | "water" | "vegetation" | "sky";
  description: string;
  position: "eye_level" | "above" | "below" | "left" | "right" | "behind" | "surrounding" | "distant";
  lightInteraction?: string; // e.g., "catches afternoon light", "glows under spotlight"
}

export interface SpatialFeature {
  type: "wall" | "dome" | "ceiling" | "floor" | "window" | "doorway" | "corridor"
    | "open_space" | "courtyard" | "path" | "staircase" | "vista" | "horizon";
  direction: SpatialDirection;
  description: string;
}

export interface HistoricalDate {
  date: string;        // "MM-DD" format for anniversary matching
  year?: number;       // Full year for "X years ago today"
  event: string;
  source: string;
}

// ── NARRATION OUTPUT ─────────────────────────────────────────────────────────

export interface AmbientNarrationCue {
  type: "visual" | "temporal" | "acoustic" | "spatial";
  text: string;
  /** Confidence that this cue is appropriate given current environment */
  confidence: number;
  /** Priority for inclusion (higher = more important) */
  priority: number;
}

export interface AcousticAdaptation {
  /** Speaking pace modifier (1.0 = normal, <1.0 = slower, >1.0 = faster) */
  paceModifier: number;
  /** Volume modifier (1.0 = normal) */
  volumeModifier: number;
  /** Preferred sentence length (words) */
  preferredSentenceLength: number;
  /** Should we add extra pauses? */
  extraPauses: boolean;
  /** Should we repeat key facts? */
  repeatKeyFacts: boolean;
  /** Tone descriptor */
  toneDescriptor: string;
  /** Maximum segment duration in seconds */
  maxSegmentSeconds: number;
}

export interface AmbientNarrationResult {
  cues: AmbientNarrationCue[];
  acousticAdaptation: AcousticAdaptation;
  warnings: string[];
}

export interface AmbientValidation {
  valid: boolean;
  errors: { code: string; message: string; stopId?: string }[];
  warnings: { code: string; message: string; stopId?: string }[];
}

// =============================================================================
// 2. VISUAL CONTEXT NARRATOR
// =============================================================================

/** Lighting-aware narration phrases */
const LIGHTING_PHRASES: Record<LightingCondition, string[]> = {
  bright_natural: [
    "Notice how the natural light brings out the warm tones in this piece...",
    "The daylight streaming in reveals details you'd miss under artificial light...",
    "With this beautiful natural light, look closely at the surface texture...",
  ],
  dim_natural: [
    "In this softer light, the shadows within the work take on new depth...",
    "The subdued natural light gives this piece an intimate, contemplative quality...",
  ],
  warm_artificial: [
    "Under these warm gallery lights, the colors glow with a richness the artist intended...",
    "The gallery lighting is carefully designed to show this piece at its best...",
  ],
  cool_artificial: [
    "The cool, even light here lets you see every detail without distortion...",
    "Under this neutral light, compare the subtle color differences across the composition...",
  ],
  dramatic: [
    "Notice how the dramatic spotlight creates shadows that echo the work's own contrasts...",
    "The focused lighting here draws your eye exactly where the artist wanted it...",
    "This theatrical lighting transforms the viewing experience — step into the pool of light...",
  ],
  golden_hour: [
    "The same golden light that inspired this painting falls on you now...",
    "This warm, low-angled light is exactly what the artist would have seen working at this hour...",
    "The golden hour bathes everything in the same warmth you see captured on this canvas...",
  ],
  night: [
    "In the darkness, the illuminated work seems to float, demanding all your attention...",
    "The night transforms this space — the work seems more vivid against the dark surroundings...",
  ],
  mixed: [
    "The play between natural and artificial light here creates an interesting dialogue with the work...",
  ],
};

/** Crowd-aware narration phrases */
const CROWD_PHRASES: Record<CrowdLevel, string[]> = {
  empty: [
    "You have this to yourself right now — take a moment to really be alone with it...",
    "It's just you and this work. That's rare. Savor it...",
  ],
  sparse: [
    "With the gallery this quiet, you can take your time. No rush...",
    "A few other visitors here, but plenty of space to find your angle...",
  ],
  moderate: [
    "Find a spot where you can see it without obstruction...",
    "Take a moment to let others pass, then step in for a closer look...",
  ],
  crowded: [
    "Despite the crowd, focus on the lower left corner — most people miss it...",
    "Don't worry about the crowd. Focus your eyes on one detail and let everything else blur...",
    "I know it's busy. Sometimes the best museum moments happen in stolen glances...",
  ],
  packed: [
    "It's packed, I know. Patience — even a glimpse of this in person beats any photograph...",
    "Try to look past the phones and selfie sticks. There. Do you see it?",
    "Sometimes you have to experience great art alongside a crowd. That's part of the story too...",
  ],
};

/**
 * Generate visual context narration cues based on lighting, crowd, and visible elements.
 */
export function generateVisualCues(
  env: EnvironmentContext,
  stop: StopFeatures,
): AmbientNarrationCue[] {
  const cues: AmbientNarrationCue[] = [];

  // ── Lighting cue ──
  const lightPhrases = LIGHTING_PHRASES[env.lighting];
  if (lightPhrases && lightPhrases.length > 0) {
    // Select phrase based on hash of stop ID for determinism
    const idx = simpleHash(stop.id + "light") % lightPhrases.length;
    cues.push({
      type: "visual",
      text: lightPhrases[idx],
      confidence: 0.90,
      priority: env.lighting === "golden_hour" || env.lighting === "dramatic" ? 9 : 6,
    });
  }

  // ── Crowd cue ──
  const crowdPhrases = CROWD_PHRASES[env.crowdLevel];
  if (crowdPhrases && crowdPhrases.length > 0) {
    const idx = simpleHash(stop.id + "crowd") % crowdPhrases.length;
    cues.push({
      type: "visual",
      text: crowdPhrases[idx],
      confidence: 0.85,
      priority: env.crowdLevel === "packed" || env.crowdLevel === "empty" ? 8 : 5,
    });
  }

  // ── Material-specific light interaction ──
  if (stop.visibleMaterials && env.lighting !== "night") {
    for (const mat of stop.visibleMaterials) {
      const interaction = getMaterialLightInteraction(mat, env.lighting);
      if (interaction) {
        cues.push({
          type: "visual",
          text: interaction,
          confidence: 0.88,
          priority: 7,
        });
        break; // Only one material cue per stop
      }
    }
  }

  // ── Spatial relationship cues from visible elements ──
  for (const elem of stop.visualElements) {
    if (elem.position === "above") {
      cues.push({
        type: "visual",
        text: `Look up — ${elem.description}`,
        confidence: 0.92,
        priority: 7,
      });
    } else if (elem.position === "behind") {
      cues.push({
        type: "visual",
        text: `Turn around — ${elem.description}`,
        confidence: 0.90,
        priority: 6,
      });
    }
  }

  return cues;
}

/** Generate material-specific light interaction phrase */
function getMaterialLightInteraction(material: string, lighting: LightingCondition): string | null {
  const mat = material.toLowerCase();
  if (mat.includes("gold") && (lighting === "bright_natural" || lighting === "golden_hour" || lighting === "warm_artificial")) {
    return "Notice how the afternoon light catches the gold leaf — it practically glows from within...";
  }
  if (mat.includes("marble") && lighting === "bright_natural") {
    return "See how the natural light reveals the translucency of the marble — you can almost sense the warmth of skin beneath the stone...";
  }
  if (mat.includes("glass") && (lighting === "bright_natural" || lighting === "golden_hour")) {
    return "The glass catches and refracts the light, creating colors the artist could never fully predict...";
  }
  if (mat.includes("bronze") && lighting === "dramatic") {
    return "Under this dramatic lighting, the bronze surface shifts between dark shadow and bright highlight with every step you take...";
  }
  if (mat.includes("fresco") && lighting === "warm_artificial") {
    return "The warm lighting here closely mimics the candlelight under which these frescoes were originally viewed...";
  }
  return null;
}

// =============================================================================
// 3. TEMPORAL CONTEXT LAYER
// =============================================================================

/** Time-of-day narration phrases */
const TIME_PHRASES: Record<TimeOfDay, string[]> = {
  early_morning: [
    "The morning quiet makes this the perfect time to notice the smallest details...",
    "At this early hour, the museum almost feels like your private collection...",
    "There's something about morning light and art — both feel like fresh starts...",
  ],
  morning: [
    "Morning is when most artists worked. You're seeing this in their light...",
    "The morning energy in this space gives everything a sense of possibility...",
  ],
  midday: [
    "At midday, the light is at its most honest — no romantic angles, just clarity...",
    "The midday bustle of the museum is part of the experience. Art was never meant to be seen in isolation...",
  ],
  afternoon: [
    "The afternoon light softens everything. This is when the museum takes on a contemplative quality...",
    "By afternoon, your eyes have adjusted. You'll notice things now that you missed this morning...",
  ],
  golden_hour: [
    "The same golden light that inspired this painting falls on you now...",
    "This is the hour painters live for — and right now, you're standing in it...",
    "The world outside is turning gold. Inside, the art seems to respond...",
  ],
  evening: [
    "In the evening, with the natural light fading, the artificial lights take over — and the mood shifts...",
    "Evening visits have a special intimacy. The crowds thin, the pace slows...",
  ],
  night: [
    "At night, with the world dark outside, this illuminated space feels almost sacred...",
    "Nighttime transforms the museum into a different place entirely...",
  ],
};

/** Season narration phrases */
const SEASON_PHRASES: Record<Season, string[]> = {
  spring: [
    "Spring outside, renewal in here — many of these works were created in exactly this season...",
    "The fresh spring light coming through the windows adds a vitality to everything you see...",
  ],
  summer: [
    "The summer sun floods this space with the kind of light that changes how you perceive color...",
    "On a warm summer day, the cool interior of the museum is a gift in itself...",
  ],
  autumn: [
    "The autumn light outside — warm and low — mirrors the palette of so many works in this collection...",
    "In autumn, the fading light outside makes the art inside feel even more alive...",
  ],
  winter: [
    "In winter, the bare trees outside mirror the starkness of this composition...",
    "The cold grey light of winter makes the warmth of these colors feel almost radical...",
    "Winter strips the world to its essentials — much like this artist did with their composition...",
  ],
};

/**
 * Generate temporal context cues based on time of day, season, and historical dates.
 */
export function generateTemporalCues(
  env: EnvironmentContext,
  stop: StopFeatures,
): AmbientNarrationCue[] {
  const cues: AmbientNarrationCue[] = [];

  // ── Time of day ──
  const timePhrases = TIME_PHRASES[env.timeOfDay];
  if (timePhrases && timePhrases.length > 0) {
    const idx = simpleHash(stop.id + "time") % timePhrases.length;
    // Outdoor/golden_hour gets higher priority
    const isOutdoorTimeRelevant = stop.siteType !== "indoor" &&
      (env.timeOfDay === "golden_hour" || env.timeOfDay === "early_morning");
    cues.push({
      type: "temporal",
      text: timePhrases[idx],
      confidence: 0.85,
      priority: isOutdoorTimeRelevant ? 9 : 5,
    });
  }

  // ── Season ──
  const seasonPhrases = SEASON_PHRASES[env.season];
  if (seasonPhrases && seasonPhrases.length > 0) {
    const idx = simpleHash(stop.id + "season") % seasonPhrases.length;
    cues.push({
      type: "temporal",
      text: seasonPhrases[idx],
      confidence: 0.80,
      priority: 4,
    });
  }

  // ── Historical date anniversaries ──
  if (stop.historicalDates) {
    const monthDay = `${String(env.currentDate.getMonth() + 1).padStart(2, "0")}-${String(env.currentDate.getDate()).padStart(2, "0")}`;
    for (const hd of stop.historicalDates) {
      if (hd.date === monthDay) {
        const yearsAgo = hd.year ? env.currentDate.getFullYear() - hd.year : undefined;
        let text: string;
        if (yearsAgo && yearsAgo > 0) {
          text = `Exactly ${yearsAgo} years ago today, ${hd.event}. You're standing in the place where it happened.`;
        } else {
          text = `On this very day in history, ${hd.event}. The coincidence is worth a moment of reflection.`;
        }
        cues.push({
          type: "temporal",
          text,
          confidence: 0.95,
          priority: 10, // Historical match = highest priority
        });
      }
    }
  }

  // ── Weather/outdoor awareness ──
  if (stop.siteType !== "indoor" && env.weatherCondition) {
    const weatherCue = getWeatherCue(env.weatherCondition, env.season);
    if (weatherCue) {
      cues.push({
        type: "temporal",
        text: weatherCue,
        confidence: 0.82,
        priority: 6,
      });
    }
  }

  return cues;
}

/** Weather-aware outdoor narration */
function getWeatherCue(weather: NonNullable<EnvironmentContext["weatherCondition"]>, season: Season): string | null {
  switch (weather) {
    case "rain":
      return "The rain adds its own soundtrack today. Ancient visitors experienced this same rhythm of water on stone...";
    case "snow":
      return "The snow transforms this place. Imagine seeing it like this for the first time, centuries ago...";
    case "fog":
      return "The fog softens the edges of everything. It's like looking at the world through a sfumato lens...";
    case "cloudy":
      return season === "autumn" || season === "winter"
        ? "The overcast sky creates a flat, even light — perfect for seeing details without shadow distortion..."
        : null;
    default:
      return null;
  }
}

// =============================================================================
// 4. ACOUSTIC ENVIRONMENT ADAPTER
// =============================================================================

/** Acoustic adaptation profiles */
const ACOUSTIC_PROFILES: Record<AcousticEnvironment, AcousticAdaptation> = {
  silent: {
    paceModifier: 0.85,       // Slower, contemplative
    volumeModifier: 0.7,      // Softer
    preferredSentenceLength: 15,
    extraPauses: true,
    repeatKeyFacts: false,
    toneDescriptor: "hushed, intimate, contemplative",
    maxSegmentSeconds: 120,
  },
  quiet: {
    paceModifier: 0.90,
    volumeModifier: 0.85,
    preferredSentenceLength: 18,
    extraPauses: true,
    repeatKeyFacts: false,
    toneDescriptor: "soft, warm, reflective",
    maxSegmentSeconds: 100,
  },
  moderate: {
    paceModifier: 1.0,
    volumeModifier: 1.0,
    preferredSentenceLength: 20,
    extraPauses: false,
    repeatKeyFacts: false,
    toneDescriptor: "clear, engaging, conversational",
    maxSegmentSeconds: 90,
  },
  noisy: {
    paceModifier: 1.1,        // Slightly faster to hold attention
    volumeModifier: 1.2,      // Louder
    preferredSentenceLength: 12,
    extraPauses: false,
    repeatKeyFacts: true,      // Repeat core facts to ensure comprehension
    toneDescriptor: "clear, emphasized, concise",
    maxSegmentSeconds: 60,
  },
  loud_outdoor: {
    paceModifier: 1.05,
    volumeModifier: 1.4,      // Significantly louder
    preferredSentenceLength: 10,
    extraPauses: true,         // Pauses between wind gusts
    repeatKeyFacts: true,
    toneDescriptor: "projected, clear, short bursts",
    maxSegmentSeconds: 45,
  },
  reverberant: {
    paceModifier: 0.80,       // Much slower for echo
    volumeModifier: 0.9,
    preferredSentenceLength: 12,
    extraPauses: true,         // Let echoes settle
    repeatKeyFacts: false,
    toneDescriptor: "slow, clear, measured — let the space breathe",
    maxSegmentSeconds: 80,
  },
};

/**
 * Get acoustic adaptation profile for the current environment.
 */
export function getAcousticAdaptation(acoustics: AcousticEnvironment): AcousticAdaptation {
  return ACOUSTIC_PROFILES[acoustics];
}

/**
 * Adapt narration text for acoustic environment.
 * Returns adjusted text with appropriate sentence lengths and emphasis.
 */
export function adaptTextForAcoustics(
  text: string,
  acoustics: AcousticEnvironment,
): { adaptedText: string; ssmlHints: string[] } {
  const profile = ACOUSTIC_PROFILES[acoustics];
  const sentences = text.split(/(?<=[.!?])\s+/).filter(s => s.length > 0);
  const ssmlHints: string[] = [];

  // ── Apply acoustic rules ──
  if (acoustics === "silent" || acoustics === "quiet") {
    // Add pause markers
    ssmlHints.push(`<prosody rate="${Math.round(profile.paceModifier * 100)}%">`);
    ssmlHints.push(`<prosody volume="${acoustics === "silent" ? "soft" : "medium"}">`);
  }

  if (acoustics === "noisy" || acoustics === "loud_outdoor") {
    // Shorten sentences if too long
    const shortened = sentences.map(s => {
      const words = s.split(/\s+/);
      if (words.length > profile.preferredSentenceLength) {
        // Split at a midpoint
        const mid = Math.ceil(words.length / 2);
        return words.slice(0, mid).join(" ") + ". " + words.slice(mid).join(" ");
      }
      return s;
    });
    ssmlHints.push(`<prosody rate="${Math.round(profile.paceModifier * 100)}%" volume="loud">`);
    return { adaptedText: shortened.join(" "), ssmlHints };
  }

  if (acoustics === "reverberant") {
    ssmlHints.push(`<prosody rate="80%">`);
    // Add breaks between sentences for echo
    const withBreaks = sentences.join(" <break time='600ms'/> ");
    return { adaptedText: withBreaks, ssmlHints };
  }

  return { adaptedText: text, ssmlHints };
}

// =============================================================================
// 5. SPATIAL AWARENESS NARRATOR
// =============================================================================

/** Spatial direction templates (by direction type) */
const SPATIAL_TEMPLATES: Record<SpatialDirection, string[]> = {
  look_up: [
    "Look up — {description}",
    "Raise your eyes — {description}",
    "Tilt your head back — {description}",
  ],
  look_down: [
    "Look at the ground beneath your feet — {description}",
    "Glance down — {description}",
  ],
  turn_around: [
    "Turn around — on the opposite wall, you'll see {description}",
    "Now face the other direction — {description}",
    "Behind you — {description}",
  ],
  step_closer: [
    "Step closer to see {description}",
    "Come closer with me — {description}",
    "Lean in — {description}",
  ],
  step_back: [
    "Stand back three steps for {description}",
    "Take a few steps back — {description}",
    "From a distance, {description}",
  ],
  look_left: [
    "To your left — {description}",
    "Glance to the left — {description}",
  ],
  look_right: [
    "To your right — {description}",
    "Look to the right — {description}",
  ],
  look_ahead: [
    "Straight ahead — {description}",
    "Right in front of you — {description}",
  ],
  look_at_ceiling: [
    "Look up at the ceiling — {description}",
    "The ceiling above you — {description}",
  ],
  look_at_dome: [
    "Look up — the dome above you is {description}",
    "Gaze upward at the dome — {description}",
  ],
  look_at_floor: [
    "The floor beneath you is {description}",
    "Look down at the floor — {description}",
  ],
  look_at_wall: [
    "This wall — {description}",
    "The wall in front of you — {description}",
  ],
  look_at_sky: [
    "Look up at the sky — {description}",
    "The sky above — {description}",
  ],
  look_at_horizon: [
    "Look toward the horizon — {description}",
    "In the distance — {description}",
  ],
  look_at_landscape: [
    "Take in the landscape around you — {description}",
    "The landscape stretching before you — {description}",
  ],
  face_the_building: [
    "Face the building — {description}",
    "Stand back and take in the façade — {description}",
  ],
  walk_around: [
    "Walk around it — {description}",
    "Circle this slowly — {description}",
  ],
};

/**
 * Generate spatial awareness narration cues.
 */
export function generateSpatialCues(
  stop: StopFeatures,
): AmbientNarrationCue[] {
  const cues: AmbientNarrationCue[] = [];

  for (const feature of stop.spatialFeatures) {
    const templates = SPATIAL_TEMPLATES[feature.direction];
    if (!templates || templates.length === 0) continue;

    const idx = simpleHash(stop.id + feature.direction) % templates.length;
    const text = templates[idx].replace("{description}", feature.description);

    cues.push({
      type: "spatial",
      text,
      confidence: 0.92,
      priority: 7,
    });
  }

  return cues;
}

/**
 * Check if a spatial direction is valid for the given site type.
 */
export function isDirectionValidForSite(direction: SpatialDirection, siteType: SiteType): boolean {
  if (siteType === "mixed") return true; // Mixed sites allow all directions

  if (siteType === "outdoor") {
    return !INDOOR_ONLY_DIRECTIONS.includes(direction);
  }

  if (siteType === "indoor") {
    return !OUTDOOR_ONLY_DIRECTIONS.includes(direction);
  }

  return true;
}

// =============================================================================
// 6. FULL AMBIENT NARRATION GENERATOR
// =============================================================================

/**
 * Generate all ambient narration cues for a stop, sorted by priority.
 */
export function generateAmbientNarration(
  env: EnvironmentContext,
  stop: StopFeatures,
): AmbientNarrationResult {
  const warnings: string[] = [];

  // Generate cues from all subsystems
  const visualCues = generateVisualCues(env, stop);
  const temporalCues = generateTemporalCues(env, stop);
  const spatialCues = generateSpatialCues(stop);
  const acousticAdaptation = getAcousticAdaptation(env.acoustics);

  // Combine and sort by priority (descending)
  const allCues = [...visualCues, ...temporalCues, ...spatialCues]
    .sort((a, b) => b.priority - a.priority);

  // Warn if outdoor cue references indoor elements
  for (const cue of spatialCues) {
    if (stop.siteType === "outdoor") {
      for (const dir of INDOOR_ONLY_DIRECTIONS) {
        if (cue.text.toLowerCase().includes("ceiling") || cue.text.toLowerCase().includes("dome") ||
            cue.text.toLowerCase().includes("wall") || cue.text.toLowerCase().includes("floor")) {
          // Only flag if the spatial feature used indoor-only direction
          const feature = stop.spatialFeatures.find(f =>
            INDOOR_ONLY_DIRECTIONS.includes(f.direction));
          if (feature) {
            warnings.push(`Indoor direction "${feature.direction}" used at outdoor stop "${stop.id}".`);
          }
        }
      }
    }
  }

  return {
    cues: allCues,
    acousticAdaptation,
    warnings,
  };
}

// =============================================================================
// 7. HARD-FAIL VALIDATORS
// =============================================================================

/**
 * Validate ambient narration against hard-fail conditions:
 *   1. Referencing visual elements not present at the current location
 *   2. Indoor spatial directions at an outdoor site
 */
export function validateAmbientNarration(
  stops: StopFeatures[],
  narrations: Map<string, AmbientNarrationResult>,
): AmbientValidation {
  const errors: AmbientValidation["errors"] = [];
  const warnings: AmbientValidation["warnings"] = [];

  for (const stop of stops) {
    const narration = narrations.get(stop.id);
    if (!narration) continue;

    // ── HARD FAIL 1: Visual elements not present ──
    for (const cue of narration.cues) {
      if (cue.type === "visual" && cue.text.includes("gold leaf")) {
        const hasGold = stop.visibleMaterials?.some(m => m.toLowerCase().includes("gold"));
        if (!hasGold) {
          errors.push({
            code: "VISUAL_NOT_PRESENT",
            message: `Stop "${stop.id}": References gold leaf but no gold material is listed in visibleMaterials.`,
            stopId: stop.id,
          });
        }
      }
      if (cue.type === "visual" && cue.text.includes("marble")) {
        const hasMarble = stop.visibleMaterials?.some(m => m.toLowerCase().includes("marble"));
        if (!hasMarble) {
          errors.push({
            code: "VISUAL_NOT_PRESENT",
            message: `Stop "${stop.id}": References marble but no marble is listed in visibleMaterials.`,
            stopId: stop.id,
          });
        }
      }
    }

    // ── HARD FAIL 2: Indoor directions at outdoor site ──
    if (stop.siteType === "outdoor") {
      for (const feature of stop.spatialFeatures) {
        if (INDOOR_ONLY_DIRECTIONS.includes(feature.direction)) {
          errors.push({
            code: "INDOOR_DIRECTION_OUTDOOR",
            message: `Stop "${stop.id}": Indoor direction "${feature.direction}" used at outdoor site.`,
            stopId: stop.id,
          });
        }
      }
    }

    // ── HARD FAIL 2b: Outdoor directions at indoor site ──
    if (stop.siteType === "indoor") {
      for (const feature of stop.spatialFeatures) {
        if (OUTDOOR_ONLY_DIRECTIONS.includes(feature.direction)) {
          errors.push({
            code: "OUTDOOR_DIRECTION_INDOOR",
            message: `Stop "${stop.id}": Outdoor direction "${feature.direction}" used at indoor site.`,
            stopId: stop.id,
          });
        }
      }
    }

    // ── Warnings ──
    for (const w of narration.warnings) {
      warnings.push({ code: "NARRATION_WARNING", message: w, stopId: stop.id });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validate a single stop's spatial features against its site type.
 * Returns list of invalid direction usages.
 */
export function validateStopDirections(stop: StopFeatures): { direction: SpatialDirection; reason: string }[] {
  const violations: { direction: SpatialDirection; reason: string }[] = [];

  for (const feature of stop.spatialFeatures) {
    if (!isDirectionValidForSite(feature.direction, stop.siteType)) {
      if (stop.siteType === "outdoor" && INDOOR_ONLY_DIRECTIONS.includes(feature.direction)) {
        violations.push({
          direction: feature.direction,
          reason: `Indoor direction "${feature.direction}" used at outdoor site "${stop.id}".`,
        });
      }
      if (stop.siteType === "indoor" && OUTDOOR_ONLY_DIRECTIONS.includes(feature.direction)) {
        violations.push({
          direction: feature.direction,
          reason: `Outdoor direction "${feature.direction}" used at indoor site "${stop.id}".`,
        });
      }
    }
  }

  return violations;
}

// =============================================================================
// 8. UTILITIES
// =============================================================================

/** Simple deterministic hash for consistent template selection */
function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash);
}

/**
 * Determine time of day from a Date object.
 */
export function getTimeOfDay(date: Date): TimeOfDay {
  const hour = date.getHours();
  if (hour < 7) return "early_morning";
  if (hour < 10) return "morning";
  if (hour < 13) return "midday";
  if (hour < 16) return "afternoon";
  if (hour < 18) return "golden_hour";
  if (hour < 21) return "evening";
  return "night";
}

/**
 * Determine season from a Date object (Northern Hemisphere).
 */
export function getSeason(date: Date, hemisphere: "north" | "south" = "north"): Season {
  const month = date.getMonth(); // 0-11
  let season: Season;
  if (month >= 2 && month <= 4) season = "spring";
  else if (month >= 5 && month <= 7) season = "summer";
  else if (month >= 8 && month <= 10) season = "autumn";
  else season = "winter";

  // Flip for southern hemisphere
  if (hemisphere === "south") {
    const flip: Record<Season, Season> = { spring: "autumn", summer: "winter", autumn: "spring", winter: "summer" };
    season = flip[season];
  }
  return season;
}
