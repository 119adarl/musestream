/**
 * =============================================================================
 * EMOTIONAL CALIBRATOR — Temperature System for Narration
 * =============================================================================
 *
 * Every stop in a tour gets an emotional "temperature":
 *   - Hot: excitement, discovery, passion ("This changes EVERYTHING")
 *   - Warm: appreciation, connection, fondness ("There's something beautiful...")
 *   - Cool: analysis, observation, curiosity ("Notice how...")
 *   - Cold: reverence, silence, gravity ("Stand here. Just... stand here.")
 *
 * Temperature rules (enforced by the coordinator):
 *   - Never two consecutive "hot" stops (exhausting)
 *   - Never three consecutive "cool" stops (boring)
 *   - After a "cold" moment, always follow with "warm" (emotional release)
 *   - Tour arc: warm → cool → hot → cold → warm → cool → warm (rising)
 *
 * TTS voice settings MUST match temperature:
 *   - Hot: lower stability, higher style exaggeration
 *   - Cold: higher stability, gentle, measured delivery
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type EmotionalTemperature = "hot" | "warm" | "cool" | "cold";

export interface TemperatureProfile {
  temperature: EmotionalTemperature;
  /** Keywords/phrases that mark this temperature in text */
  markers: string[];
  /** TTS voice parameters for this temperature */
  ttsSettings: TTSTemperatureSettings;
  /** Description of the intended emotional register */
  description: string;
}

export interface TTSTemperatureSettings {
  /** 0.0-1.0, higher = more stable/predictable delivery */
  stability: number;
  /** 0.0-1.0, higher = more expressive/dramatic */
  styleExaggeration: number;
  /** Speaking rate multiplier (1.0 = normal) */
  speakingRate: number;
  /** SSML break duration before the stop starts (ms) */
  leadingPauseMsec: number;
}

export interface EmotionalArcViolation {
  type: string;
  index: number;
  message: string;
}

// =============================================================================
// TEMPERATURE PROFILES
// =============================================================================

export const TEMPERATURE_PROFILES: Record<EmotionalTemperature, TemperatureProfile> = {
  hot: {
    temperature: "hot",
    markers: [
      "everything", "revolutionary", "changed", "astonishing",
      "incredible", "look at this", "can you believe",
    ],
    ttsSettings: {
      stability: 0.3,
      styleExaggeration: 0.8,
      speakingRate: 1.05,
      leadingPauseMsec: 200,
    },
    description: "Excitement, discovery, passion. The guide is energized and can't contain their enthusiasm.",
  },
  warm: {
    temperature: "warm",
    markers: [
      "beautiful", "something about", "gentle", "appreciate",
      "lovely", "touching", "fond", "connection",
    ],
    ttsSettings: {
      stability: 0.55,
      styleExaggeration: 0.5,
      speakingRate: 0.95,
      leadingPauseMsec: 400,
    },
    description: "Appreciation, connection, fondness. The guide is present, affectionate, gently drawing attention.",
  },
  cool: {
    temperature: "cool",
    markers: [
      "notice", "observe", "technique", "composition",
      "consider", "compare", "structure", "analyze",
    ],
    ttsSettings: {
      stability: 0.7,
      styleExaggeration: 0.3,
      speakingRate: 1.0,
      leadingPauseMsec: 300,
    },
    description: "Analysis, observation, curiosity. The guide is measured, thoughtful, pointing out details.",
  },
  cold: {
    temperature: "cold",
    markers: [
      "stand here", "silence", "weight", "gravity",
      "just look", "breathe", "still", "reverence",
    ],
    ttsSettings: {
      stability: 0.85,
      styleExaggeration: 0.15,
      speakingRate: 0.85,
      leadingPauseMsec: 800,
    },
    description: "Reverence, silence, gravity. The guide is hushed, deliberate, creating space for awe.",
  },
};

// =============================================================================
// TEMPERATURE DETECTION (from script text)
// =============================================================================

/**
 * Detect the dominant emotional temperature of a script.
 * Uses keyword density analysis.
 */
export function detectTemperature(scriptText: string): EmotionalTemperature {
  const lower = scriptText.toLowerCase();
  const scores: Record<EmotionalTemperature, number> = {
    hot: 0, warm: 0, cool: 0, cold: 0,
  };

  for (const [temp, profile] of Object.entries(TEMPERATURE_PROFILES)) {
    for (const marker of profile.markers) {
      if (lower.includes(marker)) {
        scores[temp as EmotionalTemperature]++;
      }
    }
  }

  let best: EmotionalTemperature = "warm";
  let bestScore = -1;
  for (const [temp, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      best = temp as EmotionalTemperature;
    }
  }

  return best;
}

/**
 * Get TTS settings for a given temperature.
 */
export function getTTSSettings(temp: EmotionalTemperature): TTSTemperatureSettings {
  return TEMPERATURE_PROFILES[temp].ttsSettings;
}

// =============================================================================
// ARC VALIDATION
// =============================================================================

/**
 * Validate an array of emotional temperatures against the arc rules:
 *   - Never two consecutive "hot"
 *   - Never three consecutive "cool"
 *   - After "cold", next must be "warm"
 */
export function validateEmotionalArc(
  arc: EmotionalTemperature[],
): EmotionalArcViolation[] {
  const violations: EmotionalArcViolation[] = [];

  for (let i = 1; i < arc.length; i++) {
    if (arc[i] === "hot" && arc[i - 1] === "hot") {
      violations.push({
        type: "consecutive_hot",
        index: i,
        message: `Stops ${i - 1} and ${i} are both "hot" — emotionally exhausting`,
      });
    }
  }

  for (let i = 2; i < arc.length; i++) {
    if (arc[i] === "cool" && arc[i - 1] === "cool" && arc[i - 2] === "cool") {
      violations.push({
        type: "three_consecutive_cool",
        index: i,
        message: `Stops ${i - 2}, ${i - 1}, ${i} are all "cool" — monotonous`,
      });
    }
  }

  for (let i = 0; i < arc.length - 1; i++) {
    if (arc[i] === "cold" && arc[i + 1] !== "warm") {
      violations.push({
        type: "cold_without_warm",
        index: i + 1,
        message: `Stop ${i} is "cold" but stop ${i + 1} is "${arc[i + 1]}" instead of "warm"`,
      });
    }
  }

  return violations;
}

// =============================================================================
// TEMPERATURE-AWARE TEXT HINTS
// =============================================================================

/**
 * Sentence-level modulation hints for a given temperature.
 * These guide the scriptwriter on sentence length, energy, and pacing.
 */
export function getTextModulationHints(
  temp: EmotionalTemperature,
): {
  maxSentenceLength: number;
  preferFragments: boolean;
  preferQuestions: boolean;
  pauseFrequency: "rare" | "moderate" | "frequent";
} {
  switch (temp) {
    case "hot":
      return {
        maxSentenceLength: 15,
        preferFragments: true,
        preferQuestions: false,
        pauseFrequency: "rare",
      };
    case "warm":
      return {
        maxSentenceLength: 20,
        preferFragments: false,
        preferQuestions: false,
        pauseFrequency: "moderate",
      };
    case "cool":
      return {
        maxSentenceLength: 22,
        preferFragments: false,
        preferQuestions: true,
        pauseFrequency: "moderate",
      };
    case "cold":
      return {
        maxSentenceLength: 12,
        preferFragments: true,
        preferQuestions: false,
        pauseFrequency: "frequent",
      };
  }
}

/**
 * Suggest sentence-length variation pattern for a stop.
 * Ensures within-stop rhythm is not monotonous.
 */
export function suggestSentenceRhythm(
  temp: EmotionalTemperature,
): ("long" | "medium" | "short" | "fragment" | "question")[] {
  switch (temp) {
    case "hot":
      return ["medium", "short", "fragment", "long", "short", "fragment"];
    case "warm":
      return ["medium", "long", "short", "medium", "long", "question"];
    case "cool":
      return ["long", "medium", "question", "medium", "short", "long"];
    case "cold":
      return ["short", "fragment", "short", "fragment", "short"];
  }
}
