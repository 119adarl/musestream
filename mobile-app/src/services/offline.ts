// =============================================================================
// D14 Offline Cache Service
// Persists tour data, exhibits, and audio for offline playback
// Uses AsyncStorage for metadata + FileSystem for audio blobs
// =============================================================================

import {
  Museum,
  Exhibit,
  InsightEntry,
  TourSession,
  PersonalizationProfile,
  Badge,
} from '../types';

// ─── Storage Keys ───────────────────────────────────────────────────────────

const KEYS = {
  MUSEUMS: '@museum_visitor:museums',
  EXHIBITS: (museumId: string) => `@museum_visitor:exhibits:${museumId}`,
  TOUR_SESSION: '@museum_visitor:current_tour',
  VISITOR_PROFILE: '@museum_visitor:visitor_profile',
  VISITOR_HASH: '@museum_visitor:visitor_hash',
  INSIGHTS_CACHE: (museumId: string) => `@museum_visitor:insights:${museumId}`,
  BADGES: '@museum_visitor:badges',
  OFFLINE_EXHIBIT_IDS: '@museum_visitor:offline_exhibits',
  PENDING_QUESTIONS: '@museum_visitor:pending_questions',
  ACCESSIBILITY_PREFS: '@museum_visitor:accessibility',
  LAST_SYNC: '@museum_visitor:last_sync',
} as const;

// ─── AsyncStorage Wrapper ───────────────────────────────────────────────────

function getStorage() {
  return require('@react-native-async-storage/async-storage').default;
}

async function getItem<T>(key: string): Promise<T | null> {
  try {
    const raw = await getStorage().getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function setItem<T>(key: string, value: T): Promise<void> {
  try {
    await getStorage().setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`[OfflineCache] Failed to set ${key}:`, err);
  }
}

async function removeItem(key: string): Promise<void> {
  try {
    await getStorage().removeItem(key);
  } catch {
    // Silently fail
  }
}

// ─── Museum Cache ───────────────────────────────────────────────────────────

export const MuseumCache = {
  async getMuseums(): Promise<Museum[]> {
    return (await getItem<Museum[]>(KEYS.MUSEUMS)) || [];
  },

  async setMuseums(museums: Museum[]): Promise<void> {
    await setItem(KEYS.MUSEUMS, museums);
  },

  async getExhibits(museumId: string): Promise<Exhibit[]> {
    return (await getItem<Exhibit[]>(KEYS.EXHIBITS(museumId))) || [];
  },

  async setExhibits(museumId: string, exhibits: Exhibit[]): Promise<void> {
    await setItem(KEYS.EXHIBITS(museumId), exhibits);
  },
};

// ─── Tour Session Cache ─────────────────────────────────────────────────────

export const TourCache = {
  async saveTourSession(session: TourSession): Promise<void> {
    await setItem(KEYS.TOUR_SESSION, session);
  },

  async getTourSession(): Promise<TourSession | null> {
    return getItem<TourSession>(KEYS.TOUR_SESSION);
  },

  async clearTourSession(): Promise<void> {
    await removeItem(KEYS.TOUR_SESSION);
  },
};

// ─── Visitor Profile Cache ──────────────────────────────────────────────────

export const VisitorCache = {
  async getVisitorHash(): Promise<string | null> {
    return getItem<string>(KEYS.VISITOR_HASH);
  },

  async setVisitorHash(hash: string): Promise<void> {
    await setItem(KEYS.VISITOR_HASH, hash);
  },

  async getProfile(): Promise<PersonalizationProfile | null> {
    return getItem<PersonalizationProfile>(KEYS.VISITOR_PROFILE);
  },

  async setProfile(profile: PersonalizationProfile): Promise<void> {
    await setItem(KEYS.VISITOR_PROFILE, profile);
  },
};

// ─── Insight Cache ──────────────────────────────────────────────────────────

export const InsightCache = {
  async getInsights(museumId: string): Promise<InsightEntry[]> {
    return (await getItem<InsightEntry[]>(KEYS.INSIGHTS_CACHE(museumId))) || [];
  },

  async setInsights(museumId: string, insights: InsightEntry[]): Promise<void> {
    await setItem(KEYS.INSIGHTS_CACHE(museumId), insights);
  },
};

// ─── Badge Cache ────────────────────────────────────────────────────────────

export const BadgeCache = {
  async getBadges(): Promise<Badge[]> {
    return (await getItem<Badge[]>(KEYS.BADGES)) || [];
  },

  async setBadges(badges: Badge[]): Promise<void> {
    await setItem(KEYS.BADGES, badges);
  },
};

// ─── Offline Exhibits Tracker ───────────────────────────────────────────────

export const OfflineTracker = {
  async getOfflineExhibitIds(): Promise<string[]> {
    return (await getItem<string[]>(KEYS.OFFLINE_EXHIBIT_IDS)) || [];
  },

  async addOfflineExhibit(exhibitId: string): Promise<void> {
    const ids = await this.getOfflineExhibitIds();
    if (!ids.includes(exhibitId)) {
      ids.push(exhibitId);
      await setItem(KEYS.OFFLINE_EXHIBIT_IDS, ids);
    }
  },

  async removeOfflineExhibit(exhibitId: string): Promise<void> {
    const ids = await this.getOfflineExhibitIds();
    await setItem(
      KEYS.OFFLINE_EXHIBIT_IDS,
      ids.filter((id) => id !== exhibitId)
    );
  },
};

// ─── Pending Questions Queue ────────────────────────────────────────────────

export interface PendingQuestion {
  questionHash: string;
  exhibitId: string;
  museumId: string;
  sessionId: string;
  timestamp: number;
}

export const QuestionQueue = {
  async getPending(): Promise<PendingQuestion[]> {
    return (await getItem<PendingQuestion[]>(KEYS.PENDING_QUESTIONS)) || [];
  },

  async enqueue(question: PendingQuestion): Promise<void> {
    const pending = await this.getPending();
    pending.push(question);
    await setItem(KEYS.PENDING_QUESTIONS, pending);
  },

  async dequeue(questionHash: string): Promise<void> {
    const pending = await this.getPending();
    await setItem(
      KEYS.PENDING_QUESTIONS,
      pending.filter((q) => q.questionHash !== questionHash)
    );
  },

  async clear(): Promise<void> {
    await removeItem(KEYS.PENDING_QUESTIONS);
  },
};

// ─── Sync Tracking ──────────────────────────────────────────────────────────

export const SyncTracker = {
  async getLastSync(): Promise<number> {
    return (await getItem<number>(KEYS.LAST_SYNC)) || 0;
  },

  async markSynced(): Promise<void> {
    await setItem(KEYS.LAST_SYNC, Date.now());
  },

  async needsSync(maxAgeMs: number = 30 * 60 * 1000): Promise<boolean> {
    const lastSync = await this.getLastSync();
    return Date.now() - lastSync > maxAgeMs;
  },
};

// ─── Full Cache Clear ───────────────────────────────────────────────────────

export async function clearAllCache(): Promise<void> {
  try {
    await getStorage().clear();
  } catch {
    console.error('[OfflineCache] Failed to clear all cache');
  }
}
