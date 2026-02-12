/**
 * =============================================================================
 * GROUP TOUR — Public API
 * =============================================================================
 */

// Types
export type {
  GroupRoom,
  Participant,
  ParticipantRole,
  ConnectionStatus,
  RoomStatus,
  GroupTourState,
  PlaybackSync,
  GroupMessage,
  MessageType,
  GroupFavorite,
  SplitPlan,
  SplitSubgroup,
  GroupTourSummary,
  ClientEvent,
  ServerEvent,
} from "./types";
export { GROUP_DEFAULTS } from "./types";

// Room management
export {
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
  setProximityPause,
  setActiveSplit,
  addMessage,
  addFavorite,
  getFavorites,
  getMessages,
  generateGroupSummary,
  generateJoinCode,
  generateRoomId,
  expireStaleRooms,
} from "./room-manager";

// Sync engine
export {
  createSyncTick,
  computeSyncAction,
  estimateClockOffset,
  ClockSync,
  processStopChange,
  createStateSnapshot,
  createSyncBroadcaster,
} from "./sync-engine";
export type { SyncAction } from "./sync-engine";

// Proximity monitoring
export {
  ProximityTracker,
  createProximityState,
  checkStopIndexProximity,
} from "./proximity-monitor";
export type { ProximityState } from "./proximity-monitor";

// Chat
export {
  containsProfanity,
  filterProfanity,
  validateMessage,
  createMessage,
  createSystemMessage,
  checkChatRateLimit,
  formatSuggestion,
  QUICK_EMOJIS,
} from "./chat";
export type { ChatValidation, QuickEmoji } from "./chat";

// Split & rejoin
export {
  createSplitPlan,
  createSplitTimer,
  processRejoin,
  assignToSubgroup,
  getParticipantSubgroup,
  isGroupRejoined,
  validateSplitRequest,
} from "./split-manager";

// WebSocket handler
export {
  subscribe,
  unsubscribe,
  broadcast,
  sendTo,
  handleClientEvent,
  handleConnection,
  handleDisconnection,
  handleReconnection,
} from "./ws-handler";
export type { MessageSink } from "./ws-handler";
