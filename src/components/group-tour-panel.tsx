/**
 * =============================================================================
 * GROUP TOUR PANEL — UI Component
 * =============================================================================
 *
 * Floating overlay panel for group tour features:
 * - Participant avatars (colored circles with initials)
 * - Group chat (WhatsApp-style bubbles)
 * - Quick emoji reactions
 * - Proximity alert banner
 * - Split timer countdown
 * - Host controls (skip, split, end)
 * - Shared favorites list
 *
 * Design: Collapsible bottom sheet with tab navigation.
 * Inspired by WhatsApp group chat + Apple SharePlay HUD.
 * =============================================================================
 */

"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type {
  Participant,
  GroupMessage,
  GroupFavorite,
  SplitPlan,
  MessageType,
} from "@/lib/group/types";
import { QUICK_EMOJIS } from "@/lib/group/chat";
import type { UseGroupTourReturn } from "@/hooks/use-group-tour";

// =============================================================================
// TYPES
// =============================================================================

export interface GroupTourPanelProps {
  /** Group tour hook return value */
  group: UseGroupTourReturn;
  /** Current stop title (for context in messages) */
  currentStopTitle?: string;
  /** className override */
  className?: string;
}

type PanelTab = "chat" | "people" | "favorites";

// =============================================================================
// COMPONENT
// =============================================================================

export function GroupTourPanel({ group, currentStopTitle, className }: GroupTourPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<PanelTab>("chat");
  const [chatInput, setChatInput] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (isExpanded && activeTab === "chat") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [group.messages.length, isExpanded, activeTab]);

  // ─── Handlers ─────────────────────────────────────────────────────
  const handleSendMessage = useCallback(() => {
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    group.sendMessage(trimmed);
    setChatInput("");
    inputRef.current?.focus();
  }, [chatInput, group]);

  const handleSendEmoji = useCallback(
    (emoji: string) => {
      group.sendMessage(emoji, "emoji");
    },
    [group]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
      }
    },
    [handleSendMessage]
  );

  // ─── Collapsed State: Floating Pill ─────────────────────────────
  if (!isExpanded) {
    return (
      <>
        {/* Proximity Alert Banner */}
        <AnimatePresence>
          {group.isProximityPaused && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed top-4 left-4 right-4 z-50 bg-amber-500/95 text-white rounded-xl px-4 py-3 shadow-lg backdrop-blur-sm"
            >
              <div className="flex items-center gap-2">
                <span className="text-lg">⚠️</span>
                <div>
                  <p className="font-medium text-sm">Group spread out</p>
                  <p className="text-xs opacity-90">Playback paused — waiting for everyone</p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Split Timer */}
        <AnimatePresence>
          {group.splitTimerSeconds !== null && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="fixed top-4 right-4 z-50 bg-blue-600/95 text-white rounded-xl px-4 py-2 shadow-lg backdrop-blur-sm"
            >
              <p className="text-xs opacity-80">Rejoin in</p>
              <p className="text-xl font-bold tabular-nums">
                {formatTime(group.splitTimerSeconds)}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Group Pill */}
        <motion.button
          onClick={() => setIsExpanded(true)}
          className={`fixed bottom-24 right-4 z-40 flex items-center gap-2 bg-white/95 dark:bg-neutral-900/95 shadow-lg rounded-full px-3 py-2 backdrop-blur-sm border border-neutral-200 dark:border-neutral-700 ${className ?? ""}`}
          whileTap={{ scale: 0.95 }}
        >
          {/* Participant Avatars (stacked) */}
          <div className="flex -space-x-2">
            {group.participants.slice(0, 4).map((p) => (
              <ParticipantAvatar key={p.id} participant={p} size="sm" />
            ))}
            {group.participants.length > 4 && (
              <span className="w-7 h-7 rounded-full bg-neutral-300 dark:bg-neutral-600 flex items-center justify-center text-xs font-medium">
                +{group.participants.length - 4}
              </span>
            )}
          </div>

          {/* Unread indicator */}
          {group.messages.length > 0 && (
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
          )}

          {/* Connection indicator */}
          <span
            className={`w-2 h-2 rounded-full ${
              group.isConnected ? "bg-green-500" : "bg-red-500"
            }`}
          />
        </motion.button>
      </>
    );
  }

  // ─── Expanded State: Bottom Sheet ──────────────────────────────────
  return (
    <motion.div
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      exit={{ y: "100%" }}
      transition={{ type: "spring", damping: 30, stiffness: 300 }}
      className="fixed inset-x-0 bottom-0 z-50 bg-white dark:bg-neutral-900 rounded-t-2xl shadow-2xl border-t border-neutral-200 dark:border-neutral-700"
      style={{ maxHeight: "70vh" }}
    >
      {/* Handle Bar + Close */}
      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <div className="w-10 h-1 rounded-full bg-neutral-300 dark:bg-neutral-600" />
          <span className="text-xs text-neutral-500 ml-2">
            {group.participants.length} people
            {group.isConnected ? "" : " · Reconnecting..."}
          </span>
        </div>
        <button
          onClick={() => setIsExpanded(false)}
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          aria-label="Collapse panel"
        >
          ✕
        </button>
      </div>

      {/* Tab Bar */}
      <div className="flex border-b border-neutral-200 dark:border-neutral-700 px-4">
        {(["chat", "people", "favorites"] as PanelTab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2 text-sm font-medium transition-colors border-b-2 ${
              activeTab === tab
                ? "border-blue-500 text-blue-600 dark:text-blue-400"
                : "border-transparent text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300"
            }`}
          >
            {tab === "chat" ? "💬 Chat" : tab === "people" ? "👥 People" : "⭐ Favorites"}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="overflow-y-auto" style={{ maxHeight: "calc(70vh - 120px)" }}>
        {/* ─── CHAT TAB ───────────────────────────────────────── */}
        {activeTab === "chat" && (
          <div className="flex flex-col">
            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3" style={{ maxHeight: "40vh" }}>
              {group.messages.length === 0 && (
                <p className="text-center text-neutral-400 text-sm py-8">
                  No messages yet. Say hi! 👋
                </p>
              )}
              {group.messages.map((msg) => (
                <ChatBubble
                  key={msg.id}
                  message={msg}
                  isOwn={msg.senderId === group.room?.hostId}
                />
              ))}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Emoji Row */}
            <div className="flex gap-1 px-4 py-1 overflow-x-auto">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => handleSendEmoji(emoji)}
                  className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors text-lg shrink-0"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Input */}
            <div className="flex items-center gap-2 px-4 py-3 border-t border-neutral-200 dark:border-neutral-700">
              <input
                ref={inputRef}
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message the group..."
                maxLength={200}
                className="flex-1 bg-neutral-100 dark:bg-neutral-800 rounded-full px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={handleSendMessage}
                disabled={!chatInput.trim()}
                className="w-9 h-9 flex items-center justify-center rounded-full bg-blue-500 text-white disabled:opacity-40 transition-opacity"
              >
                ↑
              </button>
            </div>
          </div>
        )}

        {/* ─── PEOPLE TAB ─────────────────────────────────────── */}
        {activeTab === "people" && (
          <div className="px-4 py-3 space-y-2">
            {group.participants.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-3 py-2 border-b border-neutral-100 dark:border-neutral-800 last:border-0"
              >
                <ParticipantAvatar participant={p} size="md" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {p.displayName}
                    {p.role === "host" && (
                      <span className="ml-1 text-xs bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 px-1.5 py-0.5 rounded-full">
                        Host
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {p.connectionStatus === "connected"
                      ? `At stop ${p.currentStopIndex + 1}`
                      : "Disconnected"}
                  </p>
                </div>
                <span
                  className={`w-2 h-2 rounded-full ${
                    p.connectionStatus === "connected"
                      ? "bg-green-500"
                      : p.connectionStatus === "reconnecting"
                      ? "bg-amber-500 animate-pulse"
                      : "bg-neutral-400"
                  }`}
                />
              </div>
            ))}

            {/* Host Controls */}
            {group.isHost && (
              <div className="pt-4 space-y-2">
                <p className="text-xs text-neutral-500 uppercase tracking-wider font-medium">Host Controls</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => group.skipStop("prev")}
                    className="py-2 px-3 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-sm hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                  >
                    ← Previous Stop
                  </button>
                  <button
                    onClick={() => group.skipStop("next")}
                    className="py-2 px-3 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-sm hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                  >
                    Next Stop →
                  </button>
                  <button
                    onClick={() => group.startSplit(0, 15)}
                    className="py-2 px-3 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 text-sm hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors"
                  >
                    🔀 Split Group
                  </button>
                  <button
                    onClick={() => group.endTour()}
                    className="py-2 px-3 rounded-lg bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-300 text-sm hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors"
                  >
                    End Tour
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── FAVORITES TAB ──────────────────────────────────── */}
        {activeTab === "favorites" && (
          <div className="px-4 py-3 space-y-2">
            {group.favorites.length === 0 && (
              <p className="text-center text-neutral-400 text-sm py-8">
                No favorites yet. Bookmark a stop for the group! ⭐
              </p>
            )}
            {group.favorites.map((fav) => (
              <div
                key={fav.id}
                className="flex items-start gap-3 py-2 border-b border-neutral-100 dark:border-neutral-800 last:border-0"
              >
                <span className="text-lg mt-0.5">⭐</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{fav.stopTitle}</p>
                  {fav.note && (
                    <p className="text-xs text-neutral-500 mt-0.5">{fav.note}</p>
                  )}
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Added by {fav.addedByName}
                  </p>
                </div>
              </div>
            ))}

            {/* Add Favorite Button */}
            {currentStopTitle && (
              <button
                onClick={() =>
                  group.addFavorite(
                    group.groupState?.currentStopIndex ?? 0,
                    currentStopTitle
                  )
                }
                className="w-full mt-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 text-sm font-medium hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors"
              >
                ⭐ Bookmark &quot;{currentStopTitle}&quot; for Group
              </button>
            )}
          </div>
        )}
      </div>

      {/* Error Banner */}
      <AnimatePresence>
        {group.error && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute bottom-0 left-0 right-0 bg-red-500/95 text-white text-center text-sm py-2 px-4"
          >
            {group.error}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

/** Participant avatar circle with initials */
function ParticipantAvatar({
  participant,
  size = "sm",
}: {
  participant: Participant;
  size?: "sm" | "md";
}) {
  const initials = participant.displayName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sizeClass = size === "sm" ? "w-7 h-7 text-xs" : "w-9 h-9 text-sm";

  return (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center font-medium text-white ring-2 ring-white dark:ring-neutral-900`}
      style={{ backgroundColor: participant.avatarColor }}
      title={participant.displayName}
    >
      {initials}
    </div>
  );
}

/** Chat message bubble */
function ChatBubble({ message, isOwn }: { message: GroupMessage; isOwn: boolean }) {
  if (message.type === "system") {
    return (
      <div className="text-center">
        <span className="text-xs text-neutral-400 bg-neutral-100 dark:bg-neutral-800 rounded-full px-3 py-1">
          {message.content}
        </span>
      </div>
    );
  }

  if (message.type === "emoji") {
    return (
      <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
        <div className="text-center">
          <span className="text-3xl">{message.content}</span>
          <p className="text-[10px] text-neutral-400 mt-0.5">{message.senderName}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[75%] ${isOwn ? "items-end" : "items-start"}`}>
        {!isOwn && (
          <p
            className="text-[10px] font-medium mb-0.5 ml-2"
            style={{ color: message.senderColor }}
          >
            {message.senderName}
          </p>
        )}
        <div
          className={`rounded-2xl px-3 py-2 text-sm ${
            isOwn
              ? "bg-blue-500 text-white rounded-br-sm"
              : "bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-bl-sm"
          }`}
        >
          {message.content}
        </div>
        <p className={`text-[10px] text-neutral-400 mt-0.5 ${isOwn ? "text-right mr-2" : "ml-2"}`}>
          {formatMessageTime(message.timestamp)}
        </p>
      </div>
    </div>
  );
}

// =============================================================================
// HELPERS
// =============================================================================

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function formatMessageTime(timestamp: string): string {
  try {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}
