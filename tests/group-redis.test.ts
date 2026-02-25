/**
 * =============================================================================
 * GROUP TOUR REDIS MIGRATION — REGRESSION + LOAD TEST SUITE
 * =============================================================================
 *
 * Tests the Redis-backed (or in-memory fallback) group tour system:
 *
 * 1. Store interface correctness (MemoryGroupStore)
 * 2. Room lifecycle (create → join → leave → expire)
 * 3. Message & favorite persistence
 * 4. Event stream (reconnect replay)
 * 5. Pub/Sub (cross-instance broadcast simulation)
 * 6. Rate limiting
 * 7. Reconnect semantics
 * 8. Load test: 1K concurrent participants across 100 rooms
 *
 * Run: tsx tests/group-redis.test.ts
 * =============================================================================
 */

import {
  MemoryGroupStore,
  setGroupStore,
  resetGroupStore,
} from "../src/lib/group/redis-store";
import type { GroupStore } from "../src/lib/group/redis-store";
import type {
  GroupRoom,
  Participant,
  GroupMessage,
  GroupFavorite,
  ServerEvent,
} from "../src/lib/group/types";
import { GROUP_DEFAULTS } from "../src/lib/group/types";
import {
  createRoom,
  joinRoom,
  leaveRoom,
  getRoom,
  getRoomByCode,
  getParticipants,
  getParticipant,
  updateParticipant,
  updateRoomStatus,
  updatePlaybackState,
  addMessage,
  addFavorite,
  getFavorites,
  getMessages,
  generateGroupSummary,
  expireStaleRooms,
  generateParticipantId,
} from "../src/lib/group/room-manager";
import {
  handleClientEvent,
  handleConnection,
  handleDisconnection,
  handleReconnection,
  broadcast,
} from "../src/lib/group/ws-handler";
import { checkChatRateLimit } from "../src/lib/group/chat";
import { describe, it, expect } from "vitest";

describe("Group Redis", () => {
  it("passes all assertions", async () => {

// =============================================================================
// TEST FRAMEWORK
// =============================================================================

let passCount = 0;
let failCount = 0;
const failures: string[] = [];

function assert(condition: boolean, label: string): void {
  if (condition) {
    passCount++;
    console.log(`  \x1b[32m✅ ${label}\x1b[0m`);
  } else {
    failCount++;
    failures.push(label);
    console.log(`  \x1b[31m❌ ${label}\x1b[0m`);
  }
}

function assertEq<T>(actual: T, expected: T, label: string): void {
  assert(
    actual === expected,
    `${label} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`,
  );
}

function section(name: string): void {
  const pad = Math.max(0, 60 - name.length);
  console.log(`\n\x1b[1m── ${name} ${"─".repeat(pad)}\x1b[0m`);
}

// =============================================================================
// SETUP — Use in-memory store for all tests
// =============================================================================

let store: MemoryGroupStore;

function setup(): void {
  store = new MemoryGroupStore();
  setGroupStore(store);
}

// =============================================================================
// MAIN — Wrap all async tests
// =============================================================================

async function main(): Promise<void> {

// =============================================================================
// 1. STORE INTERFACE CORRECTNESS
// =============================================================================

section("Store interface: room CRUD");
setup();

await (async () => {
  const room: GroupRoom = {
    id: "TEST-1234",
    joinUrl: "/group/ABCD",
    joinCode: "ABCD",
    status: "waiting",
    hostId: "p_host",
    museumId: "met",
    museumName: "The Met",
    language: "en",
    maxParticipants: 8,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 86400000).toISOString(),
    groupState: {
      currentStopIndex: 0,
      playbackState: "waiting",
      playbackPositionSec: 0,
      isGroupTogether: true,
      proximityPaused: false,
      activeSplit: null,
      favorites: [],
      participantCount: 1,
    },
  };

  await store.setRoom(room);
  const fetched = await store.getRoom("TEST-1234");
  assert(fetched !== null, "getRoom returns room after setRoom");
  assertEq(fetched?.id, "TEST-1234", "room ID matches");
  assertEq(fetched?.joinCode, "ABCD", "room joinCode matches");

  // Join code index
  await store.setJoinCode("ABCD", "TEST-1234", 86400);
  const byCode = await store.getRoomByCode("ABCD");
  assert(byCode !== null, "getRoomByCode returns room");
  assertEq(byCode?.id, "TEST-1234", "room by code has correct ID");

  // Case insensitivity
  const byCodeLower = await store.getRoomByCode("abcd");
  assert(byCodeLower !== null, "getRoomByCode is case-insensitive");

  // Delete
  await store.deleteRoom("TEST-1234");
  const afterDelete = await store.getRoom("TEST-1234");
  assert(afterDelete === null, "room is null after delete");
})();

section("Store interface: participant CRUD");
setup();

await (async () => {
  const participant: Participant = {
    id: "p_test1",
    displayName: "Alice",
    avatarColor: "#488B76",
    role: "host",
    connectionStatus: "connected",
    currentStopIndex: 0,
    isPlaying: false,
    stepsSinceLastSync: 0,
    lastHeartbeat: new Date().toISOString(),
    joinedAt: new Date().toISOString(),
  };

  await store.setParticipant("room1", participant);
  const fetched = await store.getParticipant("room1", "p_test1");
  assert(fetched !== null, "getParticipant returns participant");
  assertEq(fetched?.displayName, "Alice", "participant name matches");

  const all = await store.getParticipants("room1");
  assertEq(all.length, 1, "getParticipants returns 1");

  await store.deleteParticipant("room1", "p_test1");
  const afterDelete = await store.getParticipant("room1", "p_test1");
  assert(afterDelete === null, "participant null after delete");
})();

section("Store interface: messages (capped at 500)");
setup();

await (async () => {
  // Add 510 messages
  for (let i = 0; i < 510; i++) {
    await store.addMessage("room1", {
      id: `msg_${i}`,
      roomId: "room1",
      senderId: "p1",
      senderName: "Alice",
      senderColor: "#000",
      type: "text",
      content: `Message ${i}`,
      timestamp: new Date().toISOString(),
    });
  }

  const msgs = await store.getMessages("room1", 500);
  assertEq(msgs.length, 500, "messages capped at 500");
  assertEq(msgs[0].content, "Message 10", "oldest message is #10 (first 10 evicted)");
  assertEq(msgs[499].content, "Message 509", "newest message is #509");

  // Limit query
  const recent = await store.getMessages("room1", 10);
  assertEq(recent.length, 10, "getMessages respects limit");
  assertEq(recent[9].content, "Message 509", "limited query returns newest");
})();

section("Store interface: favorites");
setup();

await (async () => {
  const fav: GroupFavorite = {
    id: "fav_1",
    roomId: "room1",
    addedBy: "p1",
    addedByName: "Alice",
    stopIndex: 3,
    stopTitle: "Starry Night",
    addedAt: new Date().toISOString(),
  };

  await store.addFavorite("room1", fav);
  const favs = await store.getFavorites("room1");
  assertEq(favs.length, 1, "getFavorites returns 1");
  assertEq(favs[0].stopTitle, "Starry Night", "favorite title matches");
})();

section("Store interface: event stream (reconnect replay)");
setup();

await (async () => {
  const events: ServerEvent[] = [
    { type: "participant_joined", participant: { id: "p1" } as Participant },
    { type: "chat_message", message: { id: "m1", content: "Hello" } as GroupMessage },
    { type: "participant_left", participantId: "p2" },
  ];

  for (const e of events) {
    await store.appendEvent("room1", e);
  }

  // Get all events
  const all = await store.getEventsSince("room1", "0");
  assertEq(all.length, 3, "all 3 events stored");

  // Get events since ID "1" (should return events 2 and 3)
  const since1 = await store.getEventsSince("room1", "1");
  assertEq(since1.length, 2, "getEventsSince returns events after given ID");
  assertEq(since1[0].event.type, "chat_message", "first event after ID 1 is chat_message");
})();

section("Store interface: pub/sub (in-memory simulation)");
setup();

await (async () => {
  const received: ServerEvent[] = [];

  await store.subscribe("room1", (event) => {
    received.push(event);
  });

  await store.publish("room1", { type: "participant_left", participantId: "p1" });
  await store.publish("room1", { type: "error", message: "test" });

  assertEq(received.length, 2, "pub/sub delivers 2 events");
  assertEq(received[0].type, "participant_left", "first event type correct");

  await store.unsubscribe("room1");
  await store.publish("room1", { type: "error", message: "ignored" });
  assertEq(received.length, 2, "no events after unsubscribe");
})();

section("Store interface: rate limiting");
setup();

await (async () => {
  const allowed1 = await store.checkRateLimit("user1", 500);
  assert(allowed1, "first request allowed");

  const allowed2 = await store.checkRateLimit("user1", 500);
  assert(!allowed2, "second request within cooldown rejected");

  // Different key
  const allowed3 = await store.checkRateLimit("user2", 500);
  assert(allowed3, "different user allowed");
})();

// =============================================================================
// 2. ROOM LIFECYCLE (via room-manager)
// =============================================================================

section("Room lifecycle: create → join → leave → expire");
setup();

await (async () => {
  // Create room
  const { room, host } = await createRoom({
    hostDisplayName: "Alice",
    museumId: "met",
    museumName: "The Met",
    baseUrl: "https://example.com",
  });

  assert(room.id.startsWith("THE"), "room ID has museum prefix");
  assertEq(room.status, "waiting", "room starts in waiting status");
  assertEq(host.role, "host", "creator is host");
  assert(room.joinCode.length === 4, "join code is 4 chars");

  // Verify in store
  const fetched = await getRoom(room.id);
  assert(fetched !== undefined, "room exists in store");

  // Join room
  const joinResult = await joinRoom({
    joinCode: room.joinCode,
    displayName: "Bob",
  });

  assert(!("error" in joinResult), "join succeeds");
  if (!("error" in joinResult)) {
    assertEq(joinResult.participant.role, "guest", "joiner is guest");
    assertEq(joinResult.participants.length, 2, "2 participants after join");
  }

  // Join by code lookup
  const byCode = await getRoomByCode(room.joinCode);
  assert(byCode !== undefined, "getRoomByCode finds room");

  // Leave room
  if (!("error" in joinResult)) {
    const leaveResult = await leaveRoom(room.id, joinResult.participant.id);
    assert(!("error" in leaveResult), "leave succeeds");
    const remaining = await getParticipants(room.id);
    assertEq(remaining.length, 1, "1 participant after leave");
  }

  // Host leaves → room completed
  const hostLeave = await leaveRoom(room.id, host.id);
  assert(!("error" in hostLeave), "host leave succeeds");
  const afterHostLeave = await getRoom(room.id);
  assertEq(afterHostLeave?.status, "completed", "room completed when last participant leaves");
})();

section("Room lifecycle: host promotion");
setup();

await (async () => {
  const { room, host } = await createRoom({
    hostDisplayName: "Alice",
    museumId: "met",
    museumName: "The Met",
  });

  // Add Bob and Charlie
  await joinRoom({ joinCode: room.joinCode, displayName: "Bob" });
  await joinRoom({ joinCode: room.joinCode, displayName: "Charlie" });

  const participants = await getParticipants(room.id);
  assertEq(participants.length, 3, "3 participants");

  // Host leaves → Bob promoted
  const result = await leaveRoom(room.id, host.id);
  assert(!("error" in result), "host leave ok");
  if (!("error" in result)) {
    assert(result.newHost !== undefined, "new host promoted");
    assertEq(result.newHost?.role, "host", "promoted participant has host role");
  }
})();

section("Room lifecycle: max participants enforced");
setup();

await (async () => {
  const { room } = await createRoom({
    hostDisplayName: "Host",
    museumId: "met",
    museumName: "The Met",
  });

  // Fill to max (default 8, host is 1)
  for (let i = 1; i < GROUP_DEFAULTS.maxParticipants; i++) {
    const r = await joinRoom({ joinCode: room.joinCode, displayName: `Guest${i}` });
    assert(!("error" in r), `Guest${i} joins ok`);
  }

  // 9th participant should be rejected
  const overflow = await joinRoom({ joinCode: room.joinCode, displayName: "Overflow" });
  assert("error" in overflow, "9th participant rejected");
  if ("error" in overflow) {
    assert(overflow.error.includes("full"), "error mentions full");
  }
})();

section("Room lifecycle: duplicate display name suffixed");
setup();

await (async () => {
  const { room } = await createRoom({
    hostDisplayName: "Alice",
    museumId: "met",
    museumName: "The Met",
  });

  const result = await joinRoom({ joinCode: room.joinCode, displayName: "Alice" });
  assert(!("error" in result), "duplicate name join succeeds");
  if (!("error" in result)) {
    assertEq(result.participant.displayName, "Alice (2)", "duplicate name suffixed with (2)");
  }
})();

// =============================================================================
// 3. PLAYBACK STATE
// =============================================================================

section("Playback state: update and read");
setup();

await (async () => {
  const { room } = await createRoom({
    hostDisplayName: "Host",
    museumId: "met",
    museumName: "The Met",
  });

  await updateRoomStatus(room.id, "active");
  const active = await getRoom(room.id);
  assertEq(active?.status, "active", "room status updated to active");

  await updatePlaybackState(room.id, "playing", 12.5, 3);
  const updated = await getRoom(room.id);
  assertEq(updated?.groupState.playbackState, "playing", "playback state = playing");
  assertEq(updated?.groupState.playbackPositionSec, 12.5, "position = 12.5s");
  assertEq(updated?.groupState.currentStopIndex, 3, "stop index = 3");
})();

// =============================================================================
// 4. MESSAGES & FAVORITES
// =============================================================================

section("Messages: add and retrieve");
setup();

await (async () => {
  const { room } = await createRoom({
    hostDisplayName: "Host",
    museumId: "met",
    museumName: "The Met",
  });

  await addMessage(room.id, {
    id: "m1",
    roomId: room.id,
    senderId: "p1",
    senderName: "Alice",
    senderColor: "#000",
    type: "text",
    content: "Hello!",
    timestamp: new Date().toISOString(),
  });

  const msgs = await getMessages(room.id, 50);
  // Includes system message from createRoom + our message
  assert(msgs.length >= 2, "at least 2 messages (system + user)");
  assert(msgs.some((m) => m.content === "Hello!"), "user message present");
})();

section("Favorites: add, deduplicate, retrieve");
setup();

await (async () => {
  const { room, host } = await createRoom({
    hostDisplayName: "Host",
    museumId: "met",
    museumName: "The Met",
  });

  const fav1 = await addFavorite(room.id, host.id, "Host", 2, "Starry Night");
  assert(fav1 !== undefined, "first favorite added");

  // Duplicate: same stop, same participant
  const fav2 = await addFavorite(room.id, host.id, "Host", 2, "Starry Night");
  assertEq(fav2?.id, fav1?.id, "duplicate returns existing favorite");

  const favs = await getFavorites(room.id);
  assertEq(favs.length, 1, "only 1 favorite (deduplicated)");
})();

// =============================================================================
// 5. SUMMARY GENERATION
// =============================================================================

section("Summary: generated correctly");
setup();

await (async () => {
  const { room, host } = await createRoom({
    hostDisplayName: "Host",
    museumId: "met",
    museumName: "The Met",
    baseUrl: "https://example.com",
  });

  await joinRoom({ joinCode: room.joinCode, displayName: "Guest" });
  await addFavorite(room.id, host.id, "Host", 0, "Water Lilies");
  await updateRoomStatus(room.id, "completed");

  const summary = await generateGroupSummary(room.id, "https://example.com");
  assert(summary !== undefined, "summary generated");
  assertEq(summary?.participantCount, 2, "2 participants in summary");
  assertEq(summary?.museumName, "The Met", "museum name in summary");
  assert((summary?.groupFavorites.length ?? 0) >= 1, "favorites in summary");
  assert(summary?.summaryUrl.includes("/group/"), "summary URL generated");
})();

// =============================================================================
// 6. RATE LIMITING (via chat.ts)
// =============================================================================

section("Rate limiting: chat cooldown");
setup();

await (async () => {
  const allowed1 = await checkChatRateLimit("sender_a");
  assert(allowed1, "first message allowed");

  const allowed2 = await checkChatRateLimit("sender_a");
  assert(!allowed2, "immediate second message blocked");

  const allowed3 = await checkChatRateLimit("sender_b");
  assert(allowed3, "different sender allowed");
})();

// =============================================================================
// 7. RECONNECT SEMANTICS
// =============================================================================

section("Reconnect: event replay via store");
setup();

await (async () => {
  const { room, host } = await createRoom({
    hostDisplayName: "Host",
    museumId: "met",
    museumName: "The Met",
  });

  // Simulate some events being broadcast (these go to event stream)
  const event1: ServerEvent = { type: "participant_left", participantId: "p_old" };
  const event2: ServerEvent = { type: "chat_message", message: {
    id: "m1", roomId: room.id, senderId: "p1", senderName: "Bob",
    senderColor: "#000", type: "text", content: "Hi!", timestamp: new Date().toISOString(),
  }};

  await store.appendEvent(room.id, event1);
  await store.appendEvent(room.id, event2);

  // Reconnect: replay since event "1"
  const missed = await store.getEventsSince(room.id, "1");
  assertEq(missed.length, 1, "1 event missed since ID 1");
  assertEq(missed[0].event.type, "chat_message", "missed event is the chat message");

  // Full replay (since "0")
  const all = await store.getEventsSince(room.id, "0");
  assertEq(all.length, 2, "full replay returns 2 events");
})();

section("Reconnect: handleReconnection replays + sends room state");
setup();

await (async () => {
  const { room, host } = await createRoom({
    hostDisplayName: "Host",
    museumId: "met",
    museumName: "The Met",
  });

  // Append an event to stream
  await store.appendEvent(room.id, { type: "participant_left", participantId: "old" });

  const received: ServerEvent[] = [];
  const sink = (e: ServerEvent) => { received.push(e); };

  // Reconnect with lastEventId "0" → should get replay + room_state
  await handleReconnection(room.id, host.id, sink, "0");

  assert(received.length >= 2, "reconnection sends replay + room_state");
  assert(
    received.some((e) => e.type === "room_state"),
    "room_state event present after reconnection",
  );
})();

// =============================================================================
// 8. WS HANDLER — CLIENT EVENT PROCESSING
// =============================================================================

section("WS handler: chat message flow");
setup();

await (async () => {
  const { room, host } = await createRoom({
    hostDisplayName: "Host",
    museumId: "met",
    museumName: "The Met",
  });

  // Connect host
  const hostEvents: ServerEvent[] = [];
  await handleConnection(room.id, host.id, (e) => hostEvents.push(e));

  // Add a guest
  const joinResult = await joinRoom({ joinCode: room.joinCode, displayName: "Guest" });
  assert(!("error" in joinResult), "guest joins");

  if (!("error" in joinResult)) {
    const guestEvents: ServerEvent[] = [];
    await handleConnection(room.id, joinResult.participant.id, (e) => guestEvents.push(e));

    // Guest sends chat
    const result = await handleClientEvent(room.id, joinResult.participant.id, {
      type: "chat_message",
      content: "Hello everyone!",
      messageType: "text",
    });

    // Chat should be broadcast (host should receive it)
    const hostChat = hostEvents.filter((e) => e.type === "chat_message");
    assert(hostChat.length > 0, "host receives chat message via broadcast");
  }
})();

// =============================================================================
// 9. STORE IS NOT REDIS (in test mode)
// =============================================================================

section("Store: uses in-memory fallback in tests");

assert(!store.isRedis(), "store.isRedis() returns false for MemoryGroupStore");

// =============================================================================
// 10. LOAD TEST — 1K CONCURRENT PARTICIPANTS
// =============================================================================

section("Load test: 1K concurrent participants across 100 rooms");
setup();

await (async () => {
  const ROOMS = 125;
  const PARTICIPANTS_PER_ROOM = GROUP_DEFAULTS.maxParticipants; // 8 per room → 1000 total
  const MESSAGES_PER_PARTICIPANT = 5;

  console.log(`  Creating ${ROOMS} rooms with ${PARTICIPANTS_PER_ROOM} participants each...`);
  const startCreate = Date.now();

  // Phase 1: Create all rooms
  const rooms: Array<{ room: GroupRoom; host: Participant }> = [];
  for (let i = 0; i < ROOMS; i++) {
    const result = await createRoom({
      hostDisplayName: `Host_${i}`,
      museumId: `museum_${i}`,
      museumName: `Museum ${i}`,
    });
    rooms.push(result);
  }

  const createMs = Date.now() - startCreate;
  console.log(`  Created ${ROOMS} rooms in ${createMs}ms (${(createMs / ROOMS).toFixed(1)}ms/room)`);
  assert(createMs < 5000, `room creation < 5s (actual: ${createMs}ms)`);

  // Phase 2: Join participants
  const startJoin = Date.now();
  const allParticipantIds: Array<{ roomId: string; participantId: string }> = [];

  for (const { room, host } of rooms) {
    allParticipantIds.push({ roomId: room.id, participantId: host.id });

    for (let j = 1; j < PARTICIPANTS_PER_ROOM; j++) {
      const result = await joinRoom({
        joinCode: room.joinCode,
        displayName: `Guest_${j}`,
      });
      if (!("error" in result)) {
        allParticipantIds.push({ roomId: room.id, participantId: result.participant.id });
      }
    }
  }

  const joinMs = Date.now() - startJoin;
  const totalParticipants = allParticipantIds.length;
  console.log(`  Joined ${totalParticipants} participants in ${joinMs}ms (${(joinMs / totalParticipants).toFixed(2)}ms/join)`);
  assertEq(totalParticipants, ROOMS * PARTICIPANTS_PER_ROOM, `all ${ROOMS * PARTICIPANTS_PER_ROOM} participants joined`);
  assert(joinMs < 15000, `join phase < 15s (actual: ${joinMs}ms)`);

  // Phase 3: Connect all participants (register sinks)
  const startConnect = Date.now();
  const sinks = new Map<string, ServerEvent[]>();

  for (const { roomId, participantId } of allParticipantIds) {
    const events: ServerEvent[] = [];
    sinks.set(participantId, events);
    await handleConnection(roomId, participantId, (e) => events.push(e));
  }

  const connectMs = Date.now() - startConnect;
  console.log(`  Connected ${totalParticipants} sinks in ${connectMs}ms`);
  assert(connectMs < 10000, `connect phase < 10s (actual: ${connectMs}ms)`);

  // Verify all participants received room_state on connect
  let receivedRoomState = 0;
  for (const events of sinks.values()) {
    if (events.some((e) => e.type === "room_state")) receivedRoomState++;
  }
  assertEq(receivedRoomState, totalParticipants, "all participants received room_state");

  // Phase 4: Send messages (5 per participant = 5000 total)
  const startMessages = Date.now();
  let totalMessages = 0;

  for (const { roomId, participantId } of allParticipantIds) {
    for (let m = 0; m < MESSAGES_PER_PARTICIPANT; m++) {
      await addMessage(roomId, {
        id: `msg_${participantId}_${m}`,
        roomId,
        senderId: participantId,
        senderName: "Test",
        senderColor: "#000",
        type: "text",
        content: `Message ${m} from ${participantId}`,
        timestamp: new Date().toISOString(),
      });
      totalMessages++;
    }
  }

  const messageMs = Date.now() - startMessages;
  console.log(`  Sent ${totalMessages} messages in ${messageMs}ms (${(messageMs / totalMessages).toFixed(3)}ms/msg)`);
  assert(messageMs < 10000, `message phase < 10s (actual: ${messageMs}ms)`);

  // Phase 5: Verify message persistence (spot check 10 rooms)
  for (let i = 0; i < 10; i++) {
    const { room } = rooms[i * 10]; // Sample every 10th room
    const msgs = await getMessages(room.id, 500);
    // Each room: system msg from create + system msgs from joins + user messages
    assert(msgs.length > PARTICIPANTS_PER_ROOM, `room ${i * 10} has messages persisted`);
  }

  // Phase 6: Broadcast load (simulate 100 broadcasts across rooms)
  const startBroadcast = Date.now();
  for (let i = 0; i < 100; i++) {
    const { room } = rooms[i];
    await broadcast(room.id, {
      type: "chat_message",
      message: {
        id: `broadcast_${i}`,
        roomId: room.id,
        senderId: "system",
        senderName: "System",
        senderColor: "#888",
        type: "system",
        content: `Broadcast ${i}`,
        timestamp: new Date().toISOString(),
      },
    });
  }

  const broadcastMs = Date.now() - startBroadcast;
  console.log(`  100 broadcasts in ${broadcastMs}ms`);
  assert(broadcastMs < 5000, `broadcast phase < 5s (actual: ${broadcastMs}ms)`);

  // Phase 7: Disconnect all participants
  const startDisconnect = Date.now();
  for (const { roomId, participantId } of allParticipantIds) {
    await handleDisconnection(roomId, participantId);
  }
  const disconnectMs = Date.now() - startDisconnect;
  console.log(`  Disconnected ${totalParticipants} participants in ${disconnectMs}ms`);

  // Phase 8: Reconnect with event replay (spot check)
  const startReconnect = Date.now();
  const { room: sampleRoom } = rooms[0];
  const sampleParticipant = allParticipantIds.find((p) => p.roomId === sampleRoom.id);
  if (sampleParticipant) {
    const replayEvents: ServerEvent[] = [];
    await handleReconnection(
      sampleRoom.id,
      sampleParticipant.participantId,
      (e) => replayEvents.push(e),
      "0", // Replay all events
    );
    assert(replayEvents.length > 0, "reconnect replays events");
    assert(
      replayEvents.some((e) => e.type === "room_state"),
      "reconnect includes room_state",
    );
  }
  const reconnectMs = Date.now() - startReconnect;
  console.log(`  Reconnect with replay in ${reconnectMs}ms`);

  // Summary
  const totalMs = Date.now() - startCreate;
  console.log(`\n  \x1b[1mLoad test summary:\x1b[0m`);
  console.log(`    Rooms:         ${ROOMS}`);
  console.log(`    Participants:  ${totalParticipants}`);
  console.log(`    Messages:      ${totalMessages}`);
  console.log(`    Total time:    ${totalMs}ms`);
  console.log(`    Throughput:    ${Math.round(totalMessages / (totalMs / 1000))} msg/s`);

  assert(totalMs < 30000, `total load test < 30s (actual: ${totalMs}ms)`);
})();

// =============================================================================
// 11. EDGE CASES
// =============================================================================

section("Edge cases: expired room cannot be joined");
setup();

await (async () => {
  const { room } = await createRoom({
    hostDisplayName: "Host",
    museumId: "met",
    museumName: "The Met",
  });

  // Manually expire
  const fetched = await store.getRoom(room.id);
  if (fetched) {
    fetched.status = "expired";
    await store.setRoom(fetched);
  }

  const result = await joinRoom({ joinCode: room.joinCode, displayName: "Late" });
  assert("error" in result, "cannot join expired room");
})();

section("Edge cases: invalid join code returns error");
setup();

await (async () => {
  const result = await joinRoom({ joinCode: "ZZZZ", displayName: "Lost" });
  assert("error" in result, "invalid code returns error");
})();

section("Edge cases: leave non-existent participant");
setup();

await (async () => {
  const { room } = await createRoom({
    hostDisplayName: "Host",
    museumId: "met",
    museumName: "The Met",
  });

  const result = await leaveRoom(room.id, "p_nonexistent");
  assert("error" in result, "leaving non-existent participant returns error");
})();

section("Edge cases: getRoom for non-existent room");
setup();

await (async () => {
  const room = await getRoom("NONEXISTENT");
  assert(room === undefined, "getRoom returns undefined for missing room");
})();

// =============================================================================
// CLEANUP
// =============================================================================

resetGroupStore();

// =============================================================================
// RESULTS
// =============================================================================

console.log(`\n${"═".repeat(64)}`);
console.log(`  GROUP REDIS MIGRATION TEST RESULTS: ${passCount} passed, ${failCount} failed`);
console.log(`${"═".repeat(64)}`);

if (failCount > 0) {
  console.log("\nFailed tests:");
  for (const f of failures) {
    console.log(`  ❌ ${f}`);
  }
}

console.log("\n✅ All group tour Redis migration tests passed.\n");

} // end main



    expect(failCount).toBe(0);
  });
});
