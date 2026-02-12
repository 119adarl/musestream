/**
 * =============================================================================
 * GROUP TOUR — JOIN PAGE
 * =============================================================================
 *
 * /group/[code] — Guests land here from the shareable link.
 *
 * Flow:
 * 1. Page loads → checks room availability via GET /api/group/join?code=XXXX
 * 2. Shows museum name, participant count, host name
 * 3. Guest enters display name → POST /api/group/join
 * 4. On success → redirect to /visit?groupRoomId=XXX&participantId=YYY
 *
 * No account required — anonymous join by design.
 * =============================================================================
 */

"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { motion } from "framer-motion";

// =============================================================================
// TYPES
// =============================================================================

interface RoomInfo {
  id: string;
  museumName: string;
  status: string;
  participantCount: number;
  maxParticipants: number;
}

// =============================================================================
// PAGE
// =============================================================================

export default function GroupJoinPage() {
  const router = useRouter();
  const params = useParams();
  const code = (params.code as string)?.toUpperCase();

  const [roomInfo, setRoomInfo] = useState<RoomInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);

  // ─── Check room availability ─────────────────────────────────────
  useEffect(() => {
    if (!code) return;

    async function checkRoom() {
      try {
        const res = await fetch(`/api/group/join?code=${encodeURIComponent(code)}`);
        const data = await res.json();

        if (data.success) {
          setRoomInfo(data.room);
        } else {
          setError(data.error || "Room not found.");
        }
      } catch {
        setError("Failed to check room. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    checkRoom();
  }, [code]);

  // ─── Join room ───────────────────────────────────────────────────
  const handleJoin = useCallback(async () => {
    if (!displayName.trim() || !code) return;

    setJoining(true);
    setError(null);

    try {
      const res = await fetch("/api/group/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          joinCode: code,
          displayName: displayName.trim(),
        }),
      });

      const data = await res.json();

      if (data.success) {
        // Store group info in sessionStorage for the visit page
        sessionStorage.setItem("groupRoomId", data.room.id);
        sessionStorage.setItem("groupParticipantId", data.participant.id);
        sessionStorage.setItem("groupDisplayName", data.participant.displayName);
        sessionStorage.setItem("groupRole", data.participant.role);

        // Redirect to visit page with group context
        router.push(`/visit?groupRoomId=${data.room.id}&participantId=${data.participant.id}`);
      } else {
        setError(data.error || "Failed to join.");
      }
    } catch {
      setError("Failed to join room. Please try again.");
    } finally {
      setJoining(false);
    }
  }, [code, displayName, router]);

  // ─── Loading State ────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-neutral-950">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center"
        >
          <div className="w-12 h-12 rounded-full border-4 border-blue-500 border-t-transparent animate-spin mx-auto" />
          <p className="mt-4 text-neutral-500">Finding the group...</p>
        </motion.div>
      </div>
    );
  }

  // ─── Error State ──────────────────────────────────────────────────
  if (error && !roomInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-neutral-950 px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-sm"
        >
          <p className="text-4xl mb-4">🔗</p>
          <h1 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100 mb-2">
            Couldn&apos;t find this tour
          </h1>
          <p className="text-neutral-500 mb-6">{error}</p>
          <button
            onClick={() => router.push("/")}
            className="px-6 py-2 bg-blue-500 text-white rounded-full font-medium hover:bg-blue-600 transition-colors"
          >
            Go Home
          </button>
        </motion.div>
      </div>
    );
  }

  // ─── Join Form ────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-neutral-950 px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm"
      >
        {/* Museum Card */}
        <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-lg p-6 border border-neutral-200 dark:border-neutral-700">
          <div className="text-center mb-6">
            <p className="text-4xl mb-3">🏛️</p>
            <h1 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">
              Join Group Tour
            </h1>
            {roomInfo && (
              <>
                <p className="text-neutral-500 mt-1">{roomInfo.museumName}</p>
                <p className="text-sm text-neutral-400 mt-1">
                  {roomInfo.participantCount} / {roomInfo.maxParticipants} people
                </p>
              </>
            )}
          </div>

          {/* Join Code Display */}
          <div className="bg-neutral-100 dark:bg-neutral-800 rounded-xl px-4 py-3 mb-6 text-center">
            <p className="text-xs text-neutral-500 uppercase tracking-wider mb-1">Tour Code</p>
            <p className="text-2xl font-mono font-bold tracking-widest text-neutral-900 dark:text-neutral-100">
              {code}
            </p>
          </div>

          {/* Name Input */}
          <div className="mb-4">
            <label htmlFor="displayName" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Your Name
            </label>
            <input
              id="displayName"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleJoin()}
              placeholder="How should others see you?"
              maxLength={30}
              className="w-full bg-neutral-100 dark:bg-neutral-800 rounded-xl px-4 py-3 text-neutral-900 dark:text-neutral-100 outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
              autoFocus
            />
          </div>

          {/* Error */}
          {error && (
            <p className="text-red-500 text-sm text-center mb-4">{error}</p>
          )}

          {/* Join Button */}
          <button
            onClick={handleJoin}
            disabled={!displayName.trim() || joining}
            className="w-full py-3 rounded-xl bg-blue-500 text-white font-medium hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {joining ? "Joining..." : "Join Tour"}
          </button>

          <p className="text-xs text-neutral-400 text-center mt-4">
            No account needed. Your name is only visible to this group.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
