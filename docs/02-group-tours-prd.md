# PRD: Group Tours

**Status:** Draft  
**Author:** Agent  
**Last Updated:** 2026-02-10

---

## 1. Problem Statement

MuseumGuide supports `SocialMode` (solo/date/kids/friends/scholarly) for **tone and content adaptation**, but the product has no true **multi-device group experience**. Current state:

- One phone = one tour. No way for a partner, family member, or friend to sync.
- The "Join my tour" button (`useTourSharing`) copies a URL but has no live sync.
- Couples wanting the same narration in two earbuds need two phones running independently.
- Families with one phone must share or pass the device.
- Friends can't each explore at their own pace and re-sync.

**Opportunity:** Museums are group experiences. The product needs a lightweight group layer that works within museum constraints (low connectivity, diverse ages, varied attention spans).

---

## 2. User Segments & Their Group Needs

| Segment | SocialMode | Group Size | Key Need | Device Reality |
|---------|-----------|------------|----------|---------------|
| Solo | `solo` | 1 | N/A (baseline) | 1 phone + earbuds |
| Couple | `date` | 2 | Same narration, conversation prompts, shared moments | 1-2 phones, often 1 splitter cable |
| Family | `kids` | 2-5 | Age-adapted content, parent controls, short chunks | 1-2 phones, parent holds primary |
| Friends | `friends` | 2-6 | Parallel exploration, debate prompts, shared highlights | Each has phone; periodic meetups |
| Scholarly | `scholarly` | 1-3 | Longer stops, sources, individual pace | Each has phone |

---

## 3. UX Flows

### 3.1 Create a Group

```
Leader opens /start → selects museum → selects social mode
                    → taps "Start together" (new CTA next to "Start tour")
                    → system generates: groupCode (6 chars, e.g., "MET-7K3")
                    → shows QR code + shareable code on screen
                    → leader can start tour immediately (others join async)
```

### 3.2 Join a Group

```
Member opens /join (new route) or scans QR
      → enters 6-char code OR camera auto-reads QR
      → sees: "Joining [Leader Name]'s tour of [Museum Name]"
      → chooses: language, guide voice (independent from leader)
      → synced to leader's current stop index
      → can listen independently (own earbuds, own pace within ±2 stops)
```

### 3.3 During Tour — Sync Model

**Loose sync, not lockstep:**

- All members share the same **tour plan** (stop sequence).
- Each member has their own **playback state** (pause, play, speed).
- Each member has their own **language/voice** preferences.
- A "group position" indicator shows where others are: "Sarah is at Stop 4, you're at Stop 3."
- Leader can send "Let's meet at Stop 6" — a gentle nudge, not a forced jump.
- Anyone can save a moment; all moments aggregate to the group journal.

**Sync tolerance:** Members can be ±2 stops apart. If gap > 2, show: "Your group is ahead — skip to catch up?"

### 3.4 Post-Tour — Group Recap

- Shared summary card: "We explored 8 stops in 47 minutes"
- "Our favorites" — aggregated loved ratings
- Individual moments + shared moments
- Group photo placeholder (no camera feature — just a prompt to take one)

---

## 4. Data Model

### 4.1 New Types (extend `src/types/tour.ts`)

```typescript
interface TourGroup {
  id: string;              // UUID
  code: string;            // 6-char join code (e.g., "MET-7K3")
  museumId: string;
  visitPlanId: string;     // Shared tour plan
  socialMode: SocialMode;
  createdAt: Date;
  expiresAt: Date;         // Auto-expire after 8 hours
  leader: GroupMember;
  members: GroupMember[];
  /** Loose sync: leader's current stop index */
  leaderStopIndex: number;
  /** Active status */
  status: "active" | "paused" | "completed";
}

interface GroupMember {
  id: string;              // visitorId (anonymous)
  displayName: string;     // "Sarah", "Dad", "Guest 2" — chosen on join
  language: Language;
  guideCharacter: GuideCharacter;
  currentStopIndex: number;
  joinedAt: Date;
  lastSeenAt: Date;        // For detecting dropped members
  role: "leader" | "member";
}

interface GroupEvent {
  id: string;
  groupId: string;
  type: "member_joined" | "member_left" | "nudge" | "moment_saved" | "stop_changed";
  memberId: string;
  payload: Record<string, unknown>;
  timestamp: Date;
}
```

### 4.2 Storage Strategy

- **Primary:** Prisma/DB for group state (persists across reconnections).
- **Real-time sync:** Server-Sent Events (SSE) from `/api/group/[groupId]/events`. NOT WebSockets (simpler, works through more museum firewalls).
- **Fallback:** Polling every 10s when SSE fails. Group state is read-only for members; only leader position updates push.
- **Expiry:** Groups auto-expire after 8 hours. No PII stored beyond `displayName`.

### 4.3 API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/group/create` | POST | Leader creates group, returns `groupCode` |
| `/api/group/join` | POST | Member joins with code + display name |
| `/api/group/[id]/events` | GET (SSE) | Real-time group position updates |
| `/api/group/[id]/nudge` | POST | Leader sends "meet at stop X" |
| `/api/group/[id]/moment` | POST | Any member saves a shared moment |
| `/api/group/[id]/leave` | POST | Member leaves group |
| `/api/group/[id]/summary` | GET | Post-tour group summary data |

---

## 5. Phased Rollout

### Phase 1: Shared Tour Code (2 weeks)

**Scope:** Leader generates a code. Others join and get the same tour plan. NO live sync.

- Create `/join` page with code entry + QR scan.
- Generate `TourGroup` record on "Start together".
- Members get the same `visitPlan` but operate independently.
- Shared post-tour summary (aggregated ratings).

**What this proves:** Do people actually want to tour together? Join rate, completion rate.

**Success metrics:**
- > 5% of tours started as groups.
- > 60% of groups have ≥ 2 members.

### Phase 2: Loose Sync (3 weeks)

**Scope:** Add SSE-based position awareness. Members see where others are.

- "Sarah is at Stop 4" indicator on the visit page.
- "Skip to catch up" when > 2 stops behind.
- Leader "nudge" feature.
- Each member can choose their own language/voice.

**What this proves:** Does position awareness change group behavior? Do people use nudges?

**Success metrics:**
- > 30% of group members check others' position.
- < 10% of nudges are ignored.

### Phase 3: Group Moments & Journal (2 weeks)

**Scope:** Shared moment saving. Group recap page.

- "Save for the group" moment action.
- Post-tour group summary with aggregated highlights.
- "Our favorites" card (shared, copyable).
- Family mode: kid quote integration from `FamilyMemoryCard`.

**Success metrics:**
- > 20% of group tours save ≥ 1 shared moment.
- Share rate of group recap > 15%.

### Phase 4: Advanced Features (future)

- Audio sync: leader's phone plays on speaker, others follow text-only.
- Group voting: "Should we skip or stay?" majority wins.
- Cross-museum groups: "We visited 3 museums together this year" annual recap.

---

## 6. Technical Constraints

| Constraint | Mitigation |
|-----------|-----------|
| Poor WiFi in museums | SSE with 10s polling fallback; group state cached locally. |
| Battery drain from sync | SSE is passive; polling only when SSE fails. No GPS. |
| Privacy | No PII beyond chosen display name. Groups expire. No location tracking. |
| Existing session model | Groups wrap existing sessions; `TourGroup.visitPlanId` points to a shared `VisitPlan`. Each member has their own session. |
| Rate limits | Group events are lightweight (JSON, < 200 bytes). Rate limit: 10 events/minute/group. |

---

## 7. Out of Scope (v1)

- Audio streaming between devices (latency + bandwidth).
- Real-time voice chat.
- Cross-museum group history.
- Paid group features.
- Museum-staff-led group mode.

---

## 8. Open Questions

1. **Should the leader be able to force-jump all members?** Current proposal: nudge only. Investigate if this causes coordination issues.
2. **Display name: free text or preset?** Risk of inappropriate names. Proposal: preset list ("Mom", "Dad", "Guest 1-6", or initials).
3. **How does the group code work offline?** The code must be entered online to resolve the group. If a member loses connectivity after joining, they continue with the cached plan.
