# Offline-First Museum Tour Strategy

**Context:** Museum WiFi is unreliable — thick stone walls, basement galleries, 2000 visitors on the same AP. The tour MUST NOT break. This document defines what works offline, what degrades, and how to communicate it.

---

## 1. Current State Audit

### What exists (code-complete but partially wired)

| Component | File | Status |
|-----------|------|--------|
| `OfflineCache` (IndexedDB) | `src/lib/offline/cache.ts` | **Built.** Stores tours, stops, audio blobs, images, metadata. |
| `PrefetchService` | `src/lib/offline/prefetch.ts` | **Built.** Prefetches N stops ahead, respects metered connections. |
| `ConnectivityMonitor` | `src/lib/offline/connectivity.ts` | **Built.** Detects online/slow/intermittent/offline. |
| `OfflineBanner` | `src/components/offline-banner.tsx` | **Built.** Shows "You're offline" banner. |
| `ConnectivityStatus` | `src/lib/connectivity.ts` | **Built.** Legacy; checks `navigator.onLine` + Network Information API. |
| `OfflineCapabilities` type | `src/lib/offline/types.ts` | **Defined.** Describes what can/can't work offline. |
| `SyncState` / `PendingAction` | `src/lib/offline/types.ts` | **Defined.** Queues actions for later sync. |

### What's NOT wired

1. `PrefetchService` is never called during tour playback (no integration in `use-tour.ts`).
2. `OfflineCache` audio retrieval is not used by the TTS pipeline when network fails.
3. `PendingAction` queue (feedback, Q&A) has no sync-on-reconnect logic.
4. No service worker for app shell caching.
5. No pre-download prompt ("Download this tour for offline use?").

---

## 2. Caching Architecture

### 2.1 What to Cache (Priority Order)

| Priority | Content | When | Size Estimate | Eviction |
|----------|---------|------|---------------|----------|
| P0 | **Current tour plan** (JSON) | On tour start | ~15 KB | When new tour starts |
| P0 | **Current + next 3 stops** scripts (text) | On tour start + each `nextStop()` | ~5 KB/stop | Rolling window |
| P0 | **Current + next 2 stops** audio (mp3) | On tour start + each `nextStop()` | ~500 KB/stop | Rolling window |
| P1 | **Walking directions** text for next 3 stops | With stop prefetch | ~1 KB/stop | Rolling window |
| P1 | **Q&A context** for current stop | On stop arrival | ~3 KB/stop | Replace on next stop |
| P2 | **Museum layout** data (sections, adjacency) | On tour start | ~10 KB | Per museum, persist 7 days |
| P2 | **Artwork images** for next 2 stops | With stop prefetch, skip on metered | ~200 KB/stop | Rolling window |
| P3 | **Full tour** audio (all stops) | Only on explicit "Download for offline" | ~5 MB total | Manual delete |

### 2.2 Cache Budget

| Connection | Budget | Strategy |
|-----------|--------|----------|
| WiFi (unmetered) | 50 MB max | Prefetch 3 stops + images aggressively |
| 4G | 20 MB max | Prefetch 2 stops audio, skip images |
| 3G / slow | 5 MB max | Prefetch 1 stop audio only |
| Offline | 0 (read-only) | Serve from cache; degrade gracefully |

### 2.3 Prefetch Trigger Points

```
Tour starts           → Cache: entire tour plan + first 3 stops audio + scripts
Stop N starts playing → Prefetch: stop N+1 audio (if not cached)
Stop N finishes       → Prefetch: stop N+2 and N+3 audio
Walking transition    → Prefetch: next stop Q&A context
Network returns       → Sync pending actions + resume prefetch
```

---

## 3. Degraded Mode — What Works Without Network

### 3.1 Functionality Matrix

| Feature | Online | Slow/Intermittent | Offline |
|---------|--------|-------------------|---------|
| **Play current stop** | Full audio | Full audio (cached) | Cached audio or text fallback |
| **Play next stop** | Generate + stream | Serve cached audio | Cached audio or text fallback |
| **Walking directions** | Full | Full (cached) | Cached text (no re-speak) |
| **Transcript/captions** | Always | Always | Always (text is always cached) |
| **Q&A — ask a question** | Full grounded Q&A | Cached context Q&A | "I can't look that up right now. Here's what I prepared earlier: [cached Q&A context]" |
| **Scan artwork** | Full OCR → match | Queue scan for later | "Scanning needs a connection. I'll remember to check this when we're back online." |
| **QR anchor scan** | Resolve → directions | Resolve from cache | Cached anchors only; "I can't verify this code right now." |
| **Feedback/ratings** | Instant sync | Queue + sync later | Queue locally; sync on reconnect |
| **Issue reports** | Instant sync | Queue + sync later | Store in `localStorage`; sync on reconnect |
| **Share card** | Full | Full (all local) | Full (all local, no image upload) |
| **Start a NEW tour** | Full | Limited (long wait) | **Not possible.** Show: "Starting a tour needs a connection. Find WiFi or step outside for a moment." |
| **Language switch mid-tour** | Regenerate | Slow regenerate | **Not possible.** Show: "Language switch needs a connection. I'll keep going in [current language]." |

### 3.2 Degraded Mode Copy

All degraded-state messages follow the pattern: **Honest → Calm → Actionable.**

```typescript
// Examples (en):
const DEGRADED_COPY = {
  audioUnavailable:
    "Audio isn't available right now — I'll show you the text instead. " +
    "It reads just as well.",
  
  qaOffline:
    "I can't look that up without a connection. " +
    "Here's what I know about this piece from my notes.",
  
  scanOffline:
    "Scanning needs a connection to match what you see. " +
    "Try again in a moment, or tell me the title and I'll find it.",
  
  cantStartTour:
    "I need a connection to build your tour. " +
    "Museum WiFi usually works near the entrance — try there.",
  
  cantSwitchLanguage:
    "Switching languages needs a connection to regenerate the narration. " +
    "I'll keep going in the current language for now.",
  
  syncPending:
    "Some of your feedback is waiting to sync. " +
    "It'll go through automatically when you're back online.",
  
  prefetchPaused:
    "I'm saving data on your mobile connection. " +
    "I'll download more when WiFi is available.",
};
```

---

## 4. Implementation Plan

### Phase 1: Wire Existing Infrastructure (1 week)

**Goal:** Make the existing `OfflineCache` and `PrefetchService` actually work.

1. **`use-tour.ts`:** On `nextStop()`, call `prefetchService.prefetchUpcoming(tour, currentIndex)`.
2. **`use-tour.ts`:** On TTS request, check `offlineCache.getAudio(stopId)` first. Only hit network if cache miss.
3. **`use-tour.ts`:** On TTS failure, fall back to `offlineCache.getStop(stopId).description` + auto-show transcript.
4. **`/visit` page:** Show `OfflineBanner` when `connectivityState !== "online"`.
5. **Pending actions queue:** On reconnect (`navigator.onLine` event), flush `PendingAction[]` to server.

**Test:** Airplane mode after stop 2 → stops 3-4 play from cache → stop 5 shows text fallback.

### Phase 2: Service Worker + App Shell (1 week)

**Goal:** The app itself loads without network.

1. Register a service worker in `src/app/layout.tsx`.
2. Cache: app shell (HTML/JS/CSS), static assets, font files.
3. Strategy: **Stale-While-Revalidate** for API routes that rarely change (museum data, guide characters). **Network-First** for TTS and tour generation.
4. Add `manifest.json` for PWA install prompt.

**Test:** Kill server → reload → app shell loads → "Start tour" shows "needs connection" → resume existing tour from cache.

### Phase 3: Proactive Download (2 weeks)

**Goal:** Visitor can pre-download a tour on hotel WiFi.

1. Add "Download for offline" button on `/start` after tour generation completes.
2. Background-download all stop audio + scripts + images.
3. Show progress: "Downloading 8 stops (3.2 MB)…"
4. Store in `OfflineCache` with `source: "prefetch"`.
5. On `/visit`, detect pre-downloaded tour and skip all network requests.

**Test:** Download on WiFi → airplane mode → full tour plays with audio, all 8 stops.

### Phase 4: Adaptive Quality (1 week)

**Goal:** Automatically adjust TTS quality based on connection.

1. On 4G: request standard quality TTS (128kbps MP3, ~50 KB/min).
2. On 3G: request low quality TTS (64kbps, ~25 KB/min).
3. On 2G/slow: text-only mode, no TTS requests.
4. On WiFi: request high quality (192kbps, ~75 KB/min).
5. Show: "Using lower audio quality to save data" when downgraded.

---

## 5. Battery Considerations

| Feature | Battery Impact | Mitigation |
|---------|---------------|-----------|
| Audio playback | Moderate | Standard media playback; no special drain. |
| Prefetch (background fetch) | Low | Only fetches 2-3 stops ahead; paused when battery < 20%. |
| Wake Lock (pocket mode) | Low | Only prevents screen dim, not CPU usage. Released between stops. |
| Service Worker | Negligible | Passive; only intercepts requests. |
| SSE (group sync) | Low | Single persistent connection; less overhead than polling. |
| IndexedDB writes | Negligible | ~15 KB per stop; < 100 writes per tour. |

---

## 6. Success Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| Tour completion rate when connectivity drops | > 80% | Track tours that experience ≥ 1 offline event |
| Average cached stops available | ≥ 3 | Measure `cachedStopsAhead` at each connectivity drop |
| Silent audio failures | 0 | Every TTS error → visible text within 500ms |
| Pre-download usage | > 5% of tours | Track "Download for offline" button taps |
| Pending action sync success | > 95% | Track `PendingAction` flush rate on reconnect |
