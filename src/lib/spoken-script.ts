/**
 * Spoken Script Generator
 * Transforms structured stop data into natural, human-like spoken scripts
 * Includes anti-hallucination guardrails for low-confidence content
 * Supports multiple languages
 */

import type { VoicePacing } from "./voice-config";
import type { ProvenanceInfo, DataProvenance } from "@/types/tour";
import type { Language } from "./i18n/languages";

/**
 * Low confidence threshold - below this, we add a spoken disclaimer
 */
export const LOW_CONFIDENCE_THRESHOLD = 0.6;

/**
 * Structured spoken content for a tour stop
 */
export interface SpokenStopContent {
  /** Short intro (1-2 sentences, ~10-15 seconds) */
  shortSpoken: string;
  /** Walking direction (1 sentence, ~5-8 seconds) */
  walkingSpoken: string;
  /** Deeper content for "tell me more" (2-4 sentences, ~20-30 seconds) */
  deeperSpoken?: string;
  /** Whether a low-confidence disclaimer was added */
  hasDisclaimer: boolean;
}

/**
 * Raw stop data input for script generation
 */
export interface StopData {
  title: string;
  artist?: string;
  year?: string;
  description: string;
  sectionName: string;
  floor?: string;
  isFirstStop?: boolean;
  tourVibe?: "highlights" | "deep" | "chill";
  /** Provenance info for adding guardrails */
  provenanceInfo?: ProvenanceInfo;
  /** Language for generation */
  language?: Language;
}

/**
 * Configuration for chunking spoken content
 */
export const SPOKEN_CHUNK_CONFIG = {
  /** Target duration per chunk in seconds */
  targetDurationSec: 14,
  /** Minimum duration per chunk */
  minDurationSec: 10,
  /** Maximum duration per chunk */
  maxDurationSec: 18,
  /** Average words per second at normal pace */
  wordsPerSecond: 2.5,
  /** Pause between chunks in ms */
  interChunkPauseMs: 400,
  /** Pause after walking instruction in ms */
  afterWalkingPauseMs: 600,
};

/**
 * Conversational openers for different contexts (multilingual)
 */
const OPENERS: Record<Language, {
  firstStop: string[];
  highlights: string[];
  deep: string[];
  chill: string[];
  transition: string[];
}> = {
  en: {
    firstStop: [
      "Welcome! Let's begin with",
      "Alright, let's start your tour with",
      "Great to have you! First up,",
      "Welcome aboard. We're starting with",
    ],
    highlights: [
      "Here's",
      "This is",
      "You're looking at",
      "Now this is",
      "Take a look at",
    ],
    deep: [
      "Let's spend some time with",
      "Now here's something special.",
      "This one deserves your attention.",
      "Pause here a moment.",
    ],
    chill: [
      "Oh nice,",
      "Check this out—",
      "Here's a good one.",
      "This is pretty cool.",
    ],
    transition: [
      "Next up,",
      "Moving along,",
      "Our next stop is",
      "Now let's see",
    ],
  },
  es: {
    firstStop: [
      "¡Bienvenido! Comencemos con",
      "Muy bien, iniciemos tu recorrido con",
      "¡Qué gusto tenerte! Primero,",
      "Bienvenido. Empezamos con",
    ],
    highlights: [
      "Aquí está",
      "Esto es",
      "Estás viendo",
      "Ahora esto es",
      "Mira",
    ],
    deep: [
      "Dediquemos tiempo a",
      "Ahora aquí hay algo especial.",
      "Esta pieza merece tu atención.",
      "Pausa aquí un momento.",
    ],
    chill: [
      "Qué bien,",
      "Mira esto—",
      "Aquí hay una buena.",
      "Esto es bastante genial.",
    ],
    transition: [
      "Siguiente,",
      "Continuando,",
      "Nuestra próxima parada es",
      "Ahora veamos",
    ],
  },
};

/**
 * Walking direction templates
 */
const WALKING_TEMPLATES = {
  straight: [
    "Head straight through to the next gallery.",
    "Continue straight ahead.",
    "Keep going forward through the archway.",
  ],
  left: [
    "Turn left and follow the corridor.",
    "Take a left here and you'll see it.",
    "Head left through the doorway.",
  ],
  right: [
    "Turn right into the next room.",
    "Go right and it's just ahead.",
    "Take a right and follow the wall.",
  ],
  stairs: [
    "Head up the stairs to the next level.",
    "Take the stairs and turn right at the top.",
    "Go down one floor and follow the signs.",
  ],
  nearby: [
    "Just a few steps ahead.",
    "It's right nearby.",
    "You'll see it just around the corner.",
  ],
};

/**
 * Generate a random item from an array
 */
function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Clean and normalize text for speech
 */
function cleanForSpeech(text: string): string {
  return text
    // Remove multiple spaces
    .replace(/\s+/g, " ")
    // Remove markdown-style formatting
    .replace(/[*_~`]/g, "")
    // Normalize quotes
    .replace(/[""]/g, '"')
    .replace(/['']/g, "'")
    // Remove parenthetical references like (1890) unless part of title
    .replace(/\s*\(\d{4}\)\s*/g, " ")
    // Normalize dashes
    .replace(/—/g, "—")
    .replace(/--/g, "—")
    .trim();
}

/**
 * Shorten a description to target length while keeping it natural
 */
function shortenDescription(desc: string, maxSentences: number = 2): string {
  const sentences = desc.match(/[^.!?]+[.!?]+/g) || [desc];
  return sentences.slice(0, maxSentences).join(" ").trim();
}

/**
 * Low-confidence disclaimers (spoken naturally, multilingual)
 */
const LOW_CONFIDENCE_DISCLAIMERS: Record<Language, string[]> = {
  en: [
    "I'm not fully sure about this—here's what public sources suggest.",
    "Based on what I've gathered, though you might want to verify with museum staff.",
    "I should mention this is based on general knowledge, not verified museum data.",
  ],
  es: [
    "No estoy completamente seguro de esto—esto es lo que sugieren las fuentes públicas.",
    "Basado en lo que he recopilado, aunque podrías querer verificar con el personal del museo.",
    "Debo mencionar que esto se basa en conocimiento general, no en datos verificados del museo.",
  ],
};

/**
 * Generate spoken content from stop data
 * Adds spoken guardrails for low-confidence content
 */
export function generateSpokenContent(data: StopData): SpokenStopContent {
  const { title, artist, year, description, sectionName, floor, isFirstStop, tourVibe = "highlights", provenanceInfo, language = "en" } = data;
  
  // Check if we need a low-confidence disclaimer
  const needsDisclaimer = provenanceInfo && provenanceInfo.confidence < LOW_CONFIDENCE_THRESHOLD;
  
  // Clean inputs
  const cleanTitle = cleanForSpeech(title);
  const cleanDesc = cleanForSpeech(description);
  
  // Get language-specific openers
  const langOpeners = OPENERS[language];
  
  // Build attribution string (language-specific)
  let attribution = "";
  if (artist) {
    if (language === "es") {
      attribution = `de ${artist}`;
      if (year) {
        attribution += `, de ${year}`;
      }
    } else {
      attribution = `by ${artist}`;
      if (year) {
        attribution += `, from ${year}`;
      }
    }
  }

  // Generate short spoken (1-2 sentences)
  let shortSpoken: string;
  
  if (isFirstStop) {
    const opener = randomFrom(langOpeners.firstStop);
    shortSpoken = `${opener} ${cleanTitle}${attribution ? `, ${attribution}` : ""}. ${shortenDescription(cleanDesc, 1)}`;
  } else {
    const opener = randomFrom(langOpeners[tourVibe] || langOpeners.highlights);
    shortSpoken = `${opener} ${cleanTitle}${attribution ? `, ${attribution}` : ""}. ${shortenDescription(cleanDesc, 1)}`;
  }
  
  // Add disclaimer for low-confidence content
  if (needsDisclaimer) {
    const disclaimer = randomFrom(LOW_CONFIDENCE_DISCLAIMERS[language]);
    shortSpoken = `${disclaimer} ${shortSpoken}`;
  }

  // Generate walking direction
  const walkingSpoken = generateWalkingDirection(sectionName, floor);

  // Generate deeper content (also add disclaimer if low confidence)
  let deeperSpoken = generateDeeperContent(cleanTitle, cleanDesc, attribution, tourVibe);
  if (needsDisclaimer) {
    deeperSpoken = `Please note this is based on general knowledge. ${deeperSpoken}`;
  }

  return {
    shortSpoken: cleanForSpeech(shortSpoken),
    walkingSpoken: cleanForSpeech(walkingSpoken),
    deeperSpoken: cleanForSpeech(deeperSpoken),
    hasDisclaimer: needsDisclaimer || false,
  };
}

/**
 * Generate a walking direction based on section hints
 */
function generateWalkingDirection(sectionName: string, floor?: string): string {
  // Simple heuristics based on common section naming patterns
  const lowerSection = sectionName.toLowerCase();
  
  if (lowerSection.includes("entrance") || lowerSection.includes("lobby")) {
    return randomFrom(WALKING_TEMPLATES.straight);
  }
  if (lowerSection.includes("wing") || lowerSection.includes("gallery")) {
    if (lowerSection.includes("east") || lowerSection.includes("right")) {
      return randomFrom(WALKING_TEMPLATES.right);
    }
    if (lowerSection.includes("west") || lowerSection.includes("left")) {
      return randomFrom(WALKING_TEMPLATES.left);
    }
  }
  if (floor && (floor.includes("2") || floor.includes("upper") || floor.includes("second"))) {
    return randomFrom(WALKING_TEMPLATES.stairs);
  }
  
  // Default to nearby
  return randomFrom(WALKING_TEMPLATES.nearby);
}

/**
 * Generate deeper exploration content
 */
function generateDeeperContent(
  title: string, 
  description: string, 
  attribution: string,
  vibe: string
): string {
  // Use the full description for deeper content
  const sentences = description.match(/[^.!?]+[.!?]+/g) || [description];
  
  if (sentences.length <= 2) {
    // If description is short, add some context
    return `${title} ${attribution ? `was created ${attribution}. ` : "is "}${description} Take your time to notice the details that catch your eye.`;
  }
  
  // For longer descriptions, take 2-4 sentences
  const deepContent = sentences.slice(0, Math.min(4, sentences.length)).join(" ");
  
  // Add a reflective ending based on vibe
  const endings: Record<string, string[]> = {
    highlights: ["Notice how the artist captured this moment.", "What stands out to you?"],
    deep: ["Consider the historical context here.", "There's so much depth to explore."],
    chill: ["Pretty fascinating, right?", "Take your time with this one."],
  };
  
  const ending = randomFrom(endings[vibe] || endings.highlights);
  return `${deepContent} ${ending}`;
}

/**
 * Estimate duration of spoken text in seconds
 */
export function estimateSpokenDuration(text: string, pacing: VoicePacing = "normal"): number {
  const wordCount = text.split(/\s+/).length;
  const pacingMultipliers: Record<VoicePacing, number> = {
    calm: 0.85,
    normal: 1.0,
    fast: 1.15,
  };
  const adjustedWPS = SPOKEN_CHUNK_CONFIG.wordsPerSecond * pacingMultipliers[pacing];
  return Math.ceil(wordCount / adjustedWPS);
}

/**
 * A speech chunk optimized for natural delivery
 */
export interface SpeechChunk {
  text: string;
  durationSec: number;
  index: number;
  isWalking?: boolean;
}

/**
 * Split text into natural speech chunks (10-18 seconds each)
 */
export function chunkForSpeech(text: string, pacing: VoicePacing = "normal"): SpeechChunk[] {
  const { minDurationSec, maxDurationSec, targetDurationSec, wordsPerSecond } = SPOKEN_CHUNK_CONFIG;
  
  // Calculate word targets based on pacing
  const pacingMultipliers: Record<VoicePacing, number> = {
    calm: 0.85,
    normal: 1.0,
    fast: 1.15,
  };
  const adjustedWPS = wordsPerSecond * pacingMultipliers[pacing];
  const targetWords = Math.floor(targetDurationSec * adjustedWPS);
  const minWords = Math.floor(minDurationSec * adjustedWPS);
  const maxWords = Math.floor(maxDurationSec * adjustedWPS);
  
  // Split into sentences
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  const chunks: SpeechChunk[] = [];
  let currentChunk: string[] = [];
  let currentWordCount = 0;
  
  for (const sentence of sentences) {
    const sentenceWords = sentence.trim().split(/\s+/).length;
    
    // If adding this sentence exceeds max, start a new chunk
    if (currentWordCount + sentenceWords > maxWords && currentChunk.length > 0) {
      const chunkText = currentChunk.join(" ").trim();
      chunks.push({
        text: chunkText,
        durationSec: estimateSpokenDuration(chunkText, pacing),
        index: chunks.length,
      });
      currentChunk = [];
      currentWordCount = 0;
    }
    
    currentChunk.push(sentence.trim());
    currentWordCount += sentenceWords;
    
    // If we've reached target and have enough, complete the chunk
    if (currentWordCount >= targetWords && currentWordCount >= minWords) {
      const chunkText = currentChunk.join(" ").trim();
      chunks.push({
        text: chunkText,
        durationSec: estimateSpokenDuration(chunkText, pacing),
        index: chunks.length,
      });
      currentChunk = [];
      currentWordCount = 0;
    }
  }
  
  // Handle remaining content
  if (currentChunk.length > 0) {
    const chunkText = currentChunk.join(" ").trim();
    const wordCount = chunkText.split(/\s+/).length;
    
    // If it's too short and we have previous chunks, merge with the last one
    if (wordCount < minWords && chunks.length > 0) {
      const lastChunk = chunks[chunks.length - 1];
      const mergedText = `${lastChunk.text} ${chunkText}`;
      const mergedWordCount = mergedText.split(/\s+/).length;
      
      // Only merge if combined is still under max
      if (mergedWordCount <= maxWords * 1.2) {
        lastChunk.text = mergedText;
        lastChunk.durationSec = estimateSpokenDuration(mergedText, pacing);
      } else {
        // Otherwise keep as separate chunk
        chunks.push({
          text: chunkText,
          durationSec: estimateSpokenDuration(chunkText, pacing),
          index: chunks.length,
        });
      }
    } else {
      chunks.push({
        text: chunkText,
        durationSec: estimateSpokenDuration(chunkText, pacing),
        index: chunks.length,
      });
    }
  }
  
  // Re-index after any merging
  return chunks.map((chunk, i) => ({ ...chunk, index: i }));
}

/**
 * Generate a complete spoken script for a stop with proper chunking
 */
export function generateStopScript(
  data: StopData,
  options: {
    includeWalking?: boolean;
    includeDeeper?: boolean;
    pacing?: VoicePacing;
  } = {}
): SpeechChunk[] {
  const { includeWalking = true, includeDeeper = false, pacing = "normal" } = options;
  
  const content = generateSpokenContent(data);
  const allChunks: SpeechChunk[] = [];
  
  // Add walking instruction first (if included)
  if (includeWalking && content.walkingSpoken) {
    allChunks.push({
      text: content.walkingSpoken,
      durationSec: estimateSpokenDuration(content.walkingSpoken, pacing),
      index: 0,
      isWalking: true,
    });
  }
  
  // Add main content chunks
  const mainChunks = chunkForSpeech(content.shortSpoken, pacing);
  allChunks.push(...mainChunks.map((c, i) => ({
    ...c,
    index: allChunks.length + i,
  })));
  
  // Add deeper content if requested
  if (includeDeeper && content.deeperSpoken) {
    const deeperChunks = chunkForSpeech(content.deeperSpoken, pacing);
    allChunks.push(...deeperChunks.map((c, i) => ({
      ...c,
      index: allChunks.length + i,
    })));
  }
  
  // Final re-indexing
  return allChunks.map((chunk, i) => ({ ...chunk, index: i }));
}
