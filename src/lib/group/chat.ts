/**
 * =============================================================================
 * GROUP TOUR — IN-TOUR CHAT
 * =============================================================================
 *
 * WhatsApp-style chat bubbles for group communication during tours.
 *
 * Features:
 * - Text messages with character limit (200 chars)
 * - Quick emoji reactions (tap to react)
 * - System messages (join/leave/split notifications)
 * - Stop suggestions ("Let's go see the Mona Lisa!")
 * - Photo sharing (client-side URL only — no server uploads)
 * - Profanity filter (reuses existing moderation pipeline)
 *
 * Design decisions:
 * - Messages are ephemeral (not stored beyond room TTL)
 * - No read receipts (reduces complexity and privacy concerns)
 * - No typing indicators (museum context = brief messages)
 * - Messages include stop context (which stop was the user at)
 * =============================================================================
 */

import type { GroupMessage, MessageType, ServerEvent } from "./types";
import { GROUP_DEFAULTS } from "./types";

// =============================================================================
// PROFANITY FILTER
// =============================================================================

/**
 * Basic profanity word list.
 * In production, this integrates with the existing moderation engine
 * at src/lib/moderation/engine.ts for comprehensive filtering.
 */
const PROFANITY_PATTERNS: RegExp[] = [
  // Slurs and hate speech (abbreviated patterns)
  /\b(?:f+u+c+k+|s+h+i+t+|a+s+s+h+o+l+e+|b+i+t+c+h+|d+a+m+n+|c+r+a+p+)\b/gi,
  // Racial/ethnic slurs (pattern-based, not exhaustive)
  /\b(?:n[i1]gg[ae3]r?|k[i1]ke|sp[i1]c|ch[i1]nk|w[e3]tb[a4]ck)\b/gi,
  // Sexual content
  /\b(?:d[i1]ck|p[e3]n[i1]s|v[a4]g[i1]n[a4]|p[u0]ssy|c[o0]ck)\b/gi,
];

/** Check if a message contains profanity */
export function containsProfanity(text: string): boolean {
  return PROFANITY_PATTERNS.some((pattern) => pattern.test(text));
}

/** Replace profanity with asterisks */
export function filterProfanity(text: string): string {
  let filtered = text;
  for (const pattern of PROFANITY_PATTERNS) {
    filtered = filtered.replace(pattern, (match) => "*".repeat(match.length));
  }
  return filtered;
}

// =============================================================================
// MESSAGE VALIDATION
// =============================================================================

export interface ChatValidation {
  valid: boolean;
  error?: string;
  sanitized?: string;
}

/** Validate and sanitize a chat message */
export function validateMessage(
  content: string,
  messageType: MessageType,
  senderId: string
): ChatValidation {
  // Empty check
  const trimmed = content.trim();
  if (!trimmed) {
    return { valid: false, error: "Message cannot be empty." };
  }

  // Length check
  if (trimmed.length > GROUP_DEFAULTS.maxChatMessageLength) {
    return {
      valid: false,
      error: `Message too long (max ${GROUP_DEFAULTS.maxChatMessageLength} characters).`,
    };
  }

  // Emoji messages: single emoji, no filtering needed
  if (messageType === "emoji") {
    return { valid: true, sanitized: trimmed };
  }

  // System messages: no filtering (server-generated)
  if (messageType === "system") {
    return { valid: true, sanitized: trimmed };
  }

  // Profanity filter for text, suggestions, photos
  const sanitized = filterProfanity(trimmed);

  return { valid: true, sanitized };
}

// =============================================================================
// MESSAGE CREATION
// =============================================================================

let messageSeq = 0;

/** Create a chat message object */
export function createMessage(params: {
  roomId: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  type: MessageType;
  content: string;
  stopIndex?: number;
}): GroupMessage {
  return {
    id: `msg_${Date.now().toString(36)}_${++messageSeq}`,
    roomId: params.roomId,
    senderId: params.senderId,
    senderName: params.senderName,
    senderColor: params.senderColor,
    type: params.type,
    content: params.content,
    stopIndex: params.stopIndex,
    timestamp: new Date().toISOString(),
  };
}

/** Create a system message */
export function createSystemMessage(
  roomId: string,
  content: string,
  stopIndex?: number
): GroupMessage {
  return createMessage({
    roomId,
    senderId: "system",
    senderName: "System",
    senderColor: "#888888",
    type: "system",
    content,
    stopIndex,
  });
}

// =============================================================================
// QUICK EMOJI REACTIONS
// =============================================================================

/** Curated emoji set for museum context */
export const QUICK_EMOJIS = [
  "😍",  // Love it
  "🤩",  // Amazing
  "🤔",  // Interesting
  "😮",  // Wow
  "📸",  // Photo moment
  "👆",  // Look at this
  "⏭️",  // Next please
  "☕",  // Break time
] as const;

export type QuickEmoji = typeof QUICK_EMOJIS[number];

// =============================================================================
// SUGGESTION MESSAGES
// =============================================================================

/** Format a stop suggestion message */
export function formatSuggestion(stopTitle: string, senderName: string): string {
  return `💡 ${senderName} suggests visiting: ${stopTitle}`;
}

// =============================================================================
// RATE LIMITING (per-participant, Redis-backed for cross-instance consistency)
// =============================================================================

import { getGroupStore } from "./redis-store";

const MESSAGE_COOLDOWN_MS = 500; // Min 500ms between messages per user

/**
 * Check if a participant can send a message.
 * Uses Redis SET NX PX for atomic cross-instance rate limiting.
 * Falls back to in-memory Map when Redis is unavailable.
 */
export async function checkChatRateLimit(senderId: string): Promise<boolean> {
  return getGroupStore().checkRateLimit(`chat:${senderId}`, MESSAGE_COOLDOWN_MS);
}
