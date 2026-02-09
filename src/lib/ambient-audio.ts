/**
 * =============================================================================
 * AMBIENT AUDIO LAYERS
 * =============================================================================
 *
 * Optional soundscapes and audio clips that enhance the emotional texture of
 * a tour stop without distracting from the guide narration.
 *
 * ARCHITECTURE:
 *   ExhibitData + EmotionalTone  →  selectAmbientLayers()  →  AmbientAudioPlan
 *   (context)                        (matching)                  (for UI playback)
 *
 * LAYER TYPES:
 *   1. Soundscape  — continuous ambient loop (market bustle, cathedral echo,
 *                    rain on stone, workshop hammering). Plays at low volume
 *                    underneath narration.
 *   2. Era music   — period-appropriate background music (lute, koto, gamelan,
 *                    harpsichord). Fades in/out around narration.
 *   3. Audio clip  — short spoken excerpt, reading, or sound effect that
 *                    punctuates a specific moment (artist's own words, a bell
 *                    tolling, a crowd murmur). Played at a precise point.
 *
 * RULES:
 *   1. Ambient layers are ALWAYS optional — the tour is complete without them.
 *   2. Volume must DUCK when the guide speaks (narration ≥ 3× ambient volume).
 *   3. Transitions between soundscapes must crossfade (no hard cuts).
 *   4. Maximum 2 layers per stop (1 soundscape + 1 music OR 1 clip).
 *   5. Some stops should have SILENCE — not every stop needs ambient audio.
 *   6. Era music must be culturally appropriate and non-stereotypical.
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

/**
 * Kind of ambient audio layer.
 */
export type AmbientLayerType = "soundscape" | "era-music" | "audio-clip";

/**
 * When to play a layer relative to the guide narration.
 */
export type PlaybackTiming =
  | "continuous"       // Loop underneath entire stop (soundscape)
  | "intro"            // Play before narration begins
  | "between-acts"     // Play in the pause between narrative acts
  | "outro"            // Play after narration ends
  | "on-arrival"       // Play when visitor first reaches the stop
  | "on-linger";       // Play only if visitor lingers (deeper engagement)

/**
 * Volume ducking behaviour when narration is active.
 */
export interface DuckingConfig {
  /** Volume during narration (0.0-1.0, typically 0.05-0.15) */
  duringNarration: number;
  /** Volume when narration is paused/between stops (0.0-1.0) */
  betweenNarration: number;
  /** Fade duration in ms to transition between ducked/unducked */
  fadeDurationMs: number;
}

/**
 * A single ambient audio layer for a tour stop.
 */
export interface AmbientLayer {
  /** Unique identifier */
  id: string;
  /** Human-readable label (for UI / accessibility) */
  label: string;
  /** Type of audio layer */
  type: AmbientLayerType;
  /** When this layer should play */
  timing: PlaybackTiming;

  // ── Audio source ──────────────────────────────────────────────────────
  /**
   * Audio asset key (resolved to a URL by the UI's asset loader).
   * Format: "category/name" e.g. "soundscape/marketplace-bustling"
   */
  assetKey: string;
  /** Duration in seconds (0 = loop, >0 = one-shot) */
  durationSec: number;
  /** Whether to loop the audio */
  loop: boolean;

  // ── Mixing ────────────────────────────────────────────────────────────
  /** Base volume before ducking (0.0-1.0) */
  baseVolume: number;
  /** Ducking configuration */
  ducking: DuckingConfig;

  // ── Metadata ──────────────────────────────────────────────────────────
  /** Why this layer was chosen (for logging/debugging) */
  selectionReason: string;
  /** Cultural/historical context for the sound */
  contextNote?: string;
}

/**
 * Complete ambient audio plan for a single tour stop.
 */
export interface AmbientAudioPlan {
  /** Whether ambient audio is recommended for this stop */
  enabled: boolean;
  /** Reason if disabled (e.g., "reflective phase — silence is better") */
  disabledReason?: string;
  /** Layers to play (max 2: one soundscape/music + one clip) */
  layers: AmbientLayer[];
  /** Crossfade duration when transitioning from previous stop's ambient */
  crossfadeFromPreviousMs: number;
}

// =============================================================================
// SOUNDSCAPE LIBRARY
// =============================================================================

/**
 * A catalogue entry for a soundscape or music track.
 * Maps contextual cues (period, culture, keywords) to audio assets.
 */
interface SoundscapeEntry {
  id: string;
  label: string;
  type: AmbientLayerType;
  assetKey: string;
  durationSec: number;
  loop: boolean;
  baseVolume: number;
  /** Periods this soundscape matches (e.g., "Medieval", "Renaissance") */
  periods: string[];
  /** Cultures this soundscape matches (e.g., "Japanese", "Egyptian") */
  cultures: string[];
  /** Keywords that trigger this soundscape (matched against exhibit data) */
  keywords: string[];
  /** Emotional tones this pairs well with */
  tones: string[];
  /** Context note for the visitor */
  contextNote: string;
}

/**
 * Built-in soundscape library.
 * These are asset keys — the UI maps them to actual audio files/URLs.
 */
const SOUNDSCAPE_LIBRARY: SoundscapeEntry[] = [
  // ── Environmental soundscapes ─────────────────────────────────────────
  {
    id: "marketplace-bustle",
    label: "Bustling Marketplace",
    type: "soundscape",
    assetKey: "soundscape/marketplace-bustling",
    durationSec: 0,
    loop: true,
    baseVolume: 0.12,
    periods: ["Medieval", "Renaissance", "Ancient"],
    cultures: [],
    keywords: ["market", "trade", "merchant", "bazaar", "commerce", "silk road"],
    tones: ["playfulness", "curiosity"],
    contextNote: "The sounds of a busy marketplace — haggling voices, clinking coins, carts on cobblestone.",
  },
  {
    id: "cathedral-echo",
    label: "Cathedral Ambience",
    type: "soundscape",
    assetKey: "soundscape/cathedral-echo",
    durationSec: 0,
    loop: true,
    baseVolume: 0.10,
    periods: ["Medieval", "Gothic", "Romanesque", "Baroque"],
    cultures: ["European"],
    keywords: ["church", "cathedral", "religious", "sacred", "altarpiece", "devotion", "prayer", "chapel"],
    tones: ["reverence", "melancholy"],
    contextNote: "Hushed echoes of a stone cathedral — distant footsteps, the faint resonance of space.",
  },
  {
    id: "workshop-crafting",
    label: "Artist's Workshop",
    type: "soundscape",
    assetKey: "soundscape/workshop-crafting",
    durationSec: 0,
    loop: true,
    baseVolume: 0.10,
    periods: [],
    cultures: [],
    keywords: ["workshop", "sculptor", "forge", "chisel", "bronze", "marble", "pottery", "kiln", "craft", "carving"],
    tones: ["admiration", "wonder"],
    contextNote: "The rhythmic sounds of a workshop — chisel on stone, the hiss of a forge, hands shaping clay.",
  },
  {
    id: "battlefield-distant",
    label: "Distant Battlefield",
    type: "soundscape",
    assetKey: "soundscape/battlefield-distant",
    durationSec: 0,
    loop: true,
    baseVolume: 0.08,
    periods: [],
    cultures: [],
    keywords: ["battle", "war", "soldier", "army", "siege", "weapon", "armor", "cavalry", "conflict", "military"],
    tones: ["discomfort", "melancholy"],
    contextNote: "Distant echoes of conflict — muffled drums, faraway shouts, the weight of history.",
  },
  {
    id: "garden-birdsong",
    label: "Garden & Birdsong",
    type: "soundscape",
    assetKey: "soundscape/garden-birdsong",
    durationSec: 0,
    loop: true,
    baseVolume: 0.10,
    periods: [],
    cultures: [],
    keywords: ["garden", "landscape", "pastoral", "nature", "countryside", "flower", "spring", "plein air"],
    tones: ["wonder", "playfulness", "curiosity"],
    contextNote: "Morning birdsong in a sunlit garden — gentle wind, rustling leaves, the peace of the outdoors.",
  },
  {
    id: "ocean-waves",
    label: "Ocean Waves",
    type: "soundscape",
    assetKey: "soundscape/ocean-waves",
    durationSec: 0,
    loop: true,
    baseVolume: 0.10,
    periods: [],
    cultures: [],
    keywords: ["sea", "ocean", "maritime", "ship", "harbor", "port", "voyage", "coast", "water", "marine"],
    tones: ["wonder", "melancholy", "reverence"],
    contextNote: "The steady rhythm of ocean waves — a constant since the dawn of human exploration.",
  },
  {
    id: "rain-on-stone",
    label: "Rain on Stone",
    type: "soundscape",
    assetKey: "soundscape/rain-on-stone",
    durationSec: 0,
    loop: true,
    baseVolume: 0.08,
    periods: [],
    cultures: [],
    keywords: ["rain", "melancholy", "sorrow", "loss", "grief", "solitude", "contemplation"],
    tones: ["melancholy", "discomfort", "reverence"],
    contextNote: "Soft rain falling on old stone — a companion to moments of reflection and loss.",
  },
  {
    id: "court-murmur",
    label: "Royal Court Murmur",
    type: "soundscape",
    assetKey: "soundscape/court-murmur",
    durationSec: 0,
    loop: true,
    baseVolume: 0.10,
    periods: ["Baroque", "Rococo", "Neoclassical"],
    cultures: ["European", "French", "British"],
    keywords: ["royal", "court", "aristocrat", "palace", "throne", "noble", "versailles", "monarchy"],
    tones: ["admiration", "critique", "curiosity"],
    contextNote: "The polite murmur of a grand court — whispered conversations, rustling silk, distant footsteps on marble.",
  },
  {
    id: "temple-bells",
    label: "Temple Bells",
    type: "soundscape",
    assetKey: "soundscape/temple-bells",
    durationSec: 0,
    loop: true,
    baseVolume: 0.08,
    periods: ["Ancient", "Classical"],
    cultures: ["Japanese", "Chinese", "Buddhist", "Hindu", "Asian", "Korean"],
    keywords: ["temple", "shrine", "buddhist", "zen", "meditation", "incense", "ritual", "ceremony"],
    tones: ["reverence", "wonder", "melancholy"],
    contextNote: "Distant temple bells and the soft whisper of wind through bamboo.",
  },
  {
    id: "desert-wind",
    label: "Desert Wind",
    type: "soundscape",
    assetKey: "soundscape/desert-wind",
    durationSec: 0,
    loop: true,
    baseVolume: 0.08,
    periods: ["Ancient"],
    cultures: ["Egyptian", "Mesopotamian", "Islamic", "Persian", "Near Eastern"],
    keywords: ["desert", "sand", "pharaoh", "pyramid", "tomb", "oasis", "caravan"],
    tones: ["reverence", "wonder", "melancholy"],
    contextNote: "The vast silence of the desert — dry wind over sand, the timelessness of ancient civilisations.",
  },

  // ── Era music ─────────────────────────────────────────────────────────
  {
    id: "music-medieval-lute",
    label: "Medieval Lute",
    type: "era-music",
    assetKey: "music/medieval-lute",
    durationSec: 0,
    loop: true,
    baseVolume: 0.10,
    periods: ["Medieval", "Gothic", "Romanesque"],
    cultures: ["European"],
    keywords: ["manuscript", "illuminated", "tapestry", "feudal", "knight", "monastery"],
    tones: ["curiosity", "wonder", "reverence"],
    contextNote: "A gentle medieval lute melody — the kind of music that would have filled these halls centuries ago.",
  },
  {
    id: "music-renaissance-consort",
    label: "Renaissance Consort",
    type: "era-music",
    assetKey: "music/renaissance-consort",
    durationSec: 0,
    loop: true,
    baseVolume: 0.10,
    periods: ["Renaissance", "Early Modern"],
    cultures: ["Italian", "European", "Flemish", "Dutch"],
    keywords: ["renaissance", "humanism", "florence", "venice", "patron", "fresco"],
    tones: ["admiration", "curiosity", "wonder"],
    contextNote: "A Renaissance consort — recorders, viols, and harpsichord from the era of Botticelli and Da Vinci.",
  },
  {
    id: "music-baroque-harpsichord",
    label: "Baroque Harpsichord",
    type: "era-music",
    assetKey: "music/baroque-harpsichord",
    durationSec: 0,
    loop: true,
    baseVolume: 0.10,
    periods: ["Baroque", "17th Century", "18th Century"],
    cultures: ["European", "Dutch", "French", "German"],
    keywords: ["baroque", "vermeer", "rembrandt", "caravaggio", "golden age", "chiaroscuro"],
    tones: ["admiration", "curiosity", "wonder"],
    contextNote: "Delicate harpsichord — the sound that accompanied Vermeer's quiet interiors and Rembrandt's candlelit studios.",
  },
  {
    id: "music-japanese-koto",
    label: "Japanese Koto",
    type: "era-music",
    assetKey: "music/japanese-koto",
    durationSec: 0,
    loop: true,
    baseVolume: 0.08,
    periods: ["Edo", "Meiji", "Classical"],
    cultures: ["Japanese"],
    keywords: ["ukiyo-e", "woodblock", "samurai", "kimono", "zen", "tea ceremony", "scroll"],
    tones: ["reverence", "wonder", "melancholy"],
    contextNote: "The contemplative tones of a koto — evoking the meditative beauty of Japanese art.",
  },
  {
    id: "music-gamelan",
    label: "Gamelan Ensemble",
    type: "era-music",
    assetKey: "music/gamelan",
    durationSec: 0,
    loop: true,
    baseVolume: 0.08,
    periods: [],
    cultures: ["Indonesian", "Javanese", "Balinese", "Southeast Asian"],
    keywords: ["gamelan", "puppet", "shadow", "batik", "wayang"],
    tones: ["wonder", "curiosity", "reverence"],
    contextNote: "The shimmering tones of a gamelan ensemble — bronze and bamboo creating waves of sound.",
  },
  {
    id: "music-classical-piano",
    label: "Romantic Piano",
    type: "era-music",
    assetKey: "music/romantic-piano",
    durationSec: 0,
    loop: true,
    baseVolume: 0.10,
    periods: ["19th Century", "Romantic", "Impressionist"],
    cultures: ["European", "French", "German"],
    keywords: ["impressionist", "monet", "romantic", "salon", "academy"],
    tones: ["admiration", "melancholy", "wonder"],
    contextNote: "A soft Romantic-era piano — the musical language that inspired and accompanied the Impressionists.",
  },
  {
    id: "music-modern-ambient",
    label: "Modern Ambient",
    type: "era-music",
    assetKey: "music/modern-ambient",
    durationSec: 0,
    loop: true,
    baseVolume: 0.08,
    periods: ["20th Century", "Contemporary", "Modern", "Postmodern"],
    cultures: [],
    keywords: ["abstract", "contemporary", "installation", "minimalist", "conceptual", "avant-garde"],
    tones: ["curiosity", "discomfort", "wonder"],
    contextNote: "Sparse, atmospheric ambient sound — reflecting the open-ended nature of modern art.",
  },

  // ── Audio clips (short, one-shot) ─────────────────────────────────────
  {
    id: "clip-crowd-gasp",
    label: "Crowd's Gasp",
    type: "audio-clip",
    assetKey: "clip/crowd-gasp",
    durationSec: 3,
    loop: false,
    baseVolume: 0.15,
    periods: [],
    cultures: [],
    keywords: ["controversy", "scandal", "revolutionary", "shock", "outrage", "rejection"],
    tones: ["discomfort", "critique"],
    contextNote: "The sharp intake of breath from a scandalised crowd — how this work was first received.",
  },
  {
    id: "clip-church-bell",
    label: "Church Bell",
    type: "audio-clip",
    assetKey: "clip/church-bell",
    durationSec: 8,
    loop: false,
    baseVolume: 0.12,
    periods: ["Medieval", "Renaissance", "Baroque"],
    cultures: ["European"],
    keywords: ["church", "bell", "angelus", "vespers", "monastery", "convent"],
    tones: ["reverence", "melancholy"],
    contextNote: "A single church bell tolling — marking the passage of time across centuries.",
  },
  {
    id: "clip-quill-writing",
    label: "Quill on Parchment",
    type: "audio-clip",
    assetKey: "clip/quill-writing",
    durationSec: 5,
    loop: false,
    baseVolume: 0.10,
    periods: [],
    cultures: [],
    keywords: ["letter", "manuscript", "document", "writing", "correspondence", "diary", "journal"],
    tones: ["curiosity", "melancholy"],
    contextNote: "The scratch of a quill on parchment — the sound of someone preserving a thought for eternity.",
  },
  {
    id: "clip-applause-polite",
    label: "Polite Applause",
    type: "audio-clip",
    assetKey: "clip/applause-polite",
    durationSec: 4,
    loop: false,
    baseVolume: 0.10,
    periods: [],
    cultures: [],
    keywords: ["salon", "exhibition", "premiere", "unveiling", "debut", "gallery opening"],
    tones: ["admiration", "playfulness"],
    contextNote: "Polite applause at a gallery opening — the sound of a work finding its first audience.",
  },
  {
    id: "clip-hammer-chisel",
    label: "Hammer & Chisel",
    type: "audio-clip",
    assetKey: "clip/hammer-chisel",
    durationSec: 6,
    loop: false,
    baseVolume: 0.12,
    periods: [],
    cultures: [],
    keywords: ["sculpture", "marble", "stone", "carve", "chisel", "michelangelo", "rodin", "relief"],
    tones: ["admiration", "wonder"],
    contextNote: "The ring of hammer on chisel — every sculpture began with this sound, repeated thousands of times.",
  },
];

// =============================================================================
// DEFAULT DUCKING CONFIGS
// =============================================================================

const DUCKING_SOUNDSCAPE: DuckingConfig = {
  duringNarration: 0.05,
  betweenNarration: 0.15,
  fadeDurationMs: 1500,
};

const DUCKING_MUSIC: DuckingConfig = {
  duringNarration: 0.06,
  betweenNarration: 0.12,
  fadeDurationMs: 2000,
};

const DUCKING_CLIP: DuckingConfig = {
  duringNarration: 0.0,   // Clips don't play during narration
  betweenNarration: 0.20,
  fadeDurationMs: 500,
};

// =============================================================================
// SELECTION LOGIC
// =============================================================================

/**
 * Context used to select ambient audio for a stop.
 */
export interface AmbientSelectionContext {
  /** Exhibit period (e.g., "Renaissance", "19th Century") */
  period?: string;
  /** Exhibit culture (e.g., "Japanese", "Egyptian") */
  culture?: string;
  /** Exhibit medium (e.g., "Oil on canvas", "Bronze") */
  medium?: string;
  /** Exhibit description + significance (concatenated for keyword search) */
  textContent: string;
  /** Emotional tone for this stop */
  emotionalTone: string;
  /** Narrative phase */
  phase: "orientation" | "rising" | "climax" | "reflection";
  /** Stop index (0-based) */
  stopIndex: number;
  /** Total stops */
  totalStops: number;
}

/**
 * Score how well a soundscape entry matches a given context.
 */
function scoreSoundscapeMatch(
  entry: SoundscapeEntry,
  ctx: AmbientSelectionContext,
): number {
  let score = 0;
  const textLower = ctx.textContent.toLowerCase();

  // Period match (strong signal)
  if (ctx.period) {
    const periodLower = ctx.period.toLowerCase();
    if (entry.periods.some(p => periodLower.includes(p.toLowerCase()) || p.toLowerCase().includes(periodLower))) {
      score += 3;
    }
  }

  // Culture match (strong signal)
  if (ctx.culture) {
    const cultureLower = ctx.culture.toLowerCase();
    if (entry.cultures.some(c => cultureLower.includes(c.toLowerCase()) || c.toLowerCase().includes(cultureLower))) {
      score += 3;
    }
  }

  // Keyword match (moderate signal — count matching keywords)
  const keywordHits = entry.keywords.filter(kw => textLower.includes(kw.toLowerCase()));
  score += keywordHits.length * 1.5;

  // Medium keyword match
  if (ctx.medium) {
    const mediumLower = ctx.medium.toLowerCase();
    const mediumHits = entry.keywords.filter(kw => mediumLower.includes(kw.toLowerCase()));
    score += mediumHits.length * 1;
  }

  // Emotional tone match (moderate signal)
  if (entry.tones.includes(ctx.emotionalTone)) {
    score += 2;
  }

  return score;
}

/**
 * Select ambient audio layers for a tour stop.
 *
 * Returns an AmbientAudioPlan with 0-2 layers:
 *   - Up to 1 soundscape or era-music (continuous background)
 *   - Up to 1 audio clip (short punctuation)
 *
 * Some stops deliberately receive no ambient audio:
 *   - First stop (let the visitor settle into the guide's voice)
 *   - Reflection phase (silence is more powerful)
 *   - When no soundscape scores above the minimum threshold
 */
export function selectAmbientLayers(ctx: AmbientSelectionContext): AmbientAudioPlan {
  // ── Rule: no ambient on first stop ────────────────────────────────────
  if (ctx.stopIndex === 0) {
    return {
      enabled: false,
      disabledReason: "First stop — let the visitor settle into the guide's voice before adding layers.",
      layers: [],
      crossfadeFromPreviousMs: 0,
    };
  }

  // ── Rule: silence for reflection phase ────────────────────────────────
  if (ctx.phase === "reflection") {
    return {
      enabled: false,
      disabledReason: "Reflection phase — silence enhances contemplation.",
      layers: [],
      crossfadeFromPreviousMs: 3000, // Long fade-out of any previous ambient
    };
  }

  const layers: AmbientLayer[] = [];
  const MIN_SCORE = 2.5; // Minimum score to include a layer

  // ── Select best background layer (soundscape or era-music) ────────────
  const backgroundEntries = SOUNDSCAPE_LIBRARY.filter(
    e => e.type === "soundscape" || e.type === "era-music",
  );
  const scoredBackgrounds = backgroundEntries
    .map(entry => ({ entry, score: scoreSoundscapeMatch(entry, ctx) }))
    .filter(s => s.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score);

  if (scoredBackgrounds.length > 0) {
    const best = scoredBackgrounds[0];
    const ducking = best.entry.type === "soundscape" ? DUCKING_SOUNDSCAPE : DUCKING_MUSIC;

    layers.push({
      id: best.entry.id,
      label: best.entry.label,
      type: best.entry.type,
      timing: "continuous",
      assetKey: best.entry.assetKey,
      durationSec: best.entry.durationSec,
      loop: best.entry.loop,
      baseVolume: best.entry.baseVolume,
      ducking,
      selectionReason: `Matched context (score ${best.score.toFixed(1)}): period=${ctx.period || "?"}, culture=${ctx.culture || "?"}, tone=${ctx.emotionalTone}`,
      contextNote: best.entry.contextNote,
    });
  }

  // ── Select best audio clip (if any) ───────────────────────────────────
  const clipEntries = SOUNDSCAPE_LIBRARY.filter(e => e.type === "audio-clip");
  const scoredClips = clipEntries
    .map(entry => ({ entry, score: scoreSoundscapeMatch(entry, ctx) }))
    .filter(s => s.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score);

  if (scoredClips.length > 0) {
    const best = scoredClips[0];
    // Clips play between acts or on arrival — not continuously
    const timing: PlaybackTiming = ctx.phase === "climax" ? "on-arrival" : "between-acts";

    layers.push({
      id: best.entry.id,
      label: best.entry.label,
      type: best.entry.type,
      timing,
      assetKey: best.entry.assetKey,
      durationSec: best.entry.durationSec,
      loop: false,
      baseVolume: best.entry.baseVolume,
      ducking: DUCKING_CLIP,
      selectionReason: `Clip matched (score ${best.score.toFixed(1)}): keywords hit in exhibit text`,
      contextNote: best.entry.contextNote,
    });
  }

  // ── If no layers matched, return disabled plan ────────────────────────
  if (layers.length === 0) {
    return {
      enabled: false,
      disabledReason: "No soundscape matched the exhibit context closely enough.",
      layers: [],
      crossfadeFromPreviousMs: 2000,
    };
  }

  return {
    enabled: true,
    layers,
    crossfadeFromPreviousMs: 2500,
  };
}

/**
 * Build an AmbientSelectionContext from a planned stop's data.
 * Convenience function for use in the planner.
 */
export function buildSelectionContext(
  exhibit: {
    period?: string;
    culture?: string;
    medium?: string;
    description?: string;
    significance?: string;
    title?: string;
  },
  emotionalTone: string,
  phase: AmbientSelectionContext["phase"],
  stopIndex: number,
  totalStops: number,
): AmbientSelectionContext {
  const textParts = [
    exhibit.title || "",
    exhibit.description || "",
    exhibit.significance || "",
    exhibit.medium || "",
  ];

  return {
    period: exhibit.period,
    culture: exhibit.culture,
    medium: exhibit.medium,
    textContent: textParts.join(" "),
    emotionalTone,
    phase,
    stopIndex,
    totalStops,
  };
}
