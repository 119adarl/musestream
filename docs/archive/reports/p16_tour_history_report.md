# Agent P16: Tour History Productization — 30-Cycle Report

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | 30 |
| Data wiring tests run | 585 |
| Tests passed | 585 |
| Tests failed | 0 |
| Naive Hard Fails (BEFORE) | 5 |
| Optimized Hard Fails (AFTER) | 0 |
| **Hard Fail** | **PASS ✅** |

## Hard Fail: Cap Message References Invisible History

**PASS**: No cap message ever referenced invisible (non-existent) history.
The naive (BEFORE) system had **5** Hard Fail violations where cap messaging was shown on empty history screens.
The optimized system gates ALL cap messaging on `hasHistory === true`, eliminating the problem entirely.

## UI Flow

### Empty History Flow

```
[ Empty State ]
  ├── Empty illustration
  ├── "No tours yet" message (localized)
  ├── "Start a tour" CTA
  └── NO cap messaging (gated)
```

### Non-Empty History Flow

```
[ History List ]
  ├── Header with tour count
  ├── Search bar (museum name / date)
  ├── Tour cards (newest first)
  │   ├── Museum name + date
  │   ├── Stats (stops, duration, completion %)
  │   ├── Language badge
  │   ├── Interests tags (if enriched)
  │   ├── Replay button (if replayable)
  │   └── Delete button
  └── Cap notice (only when near/at cap)

[ Search Active ]
  ├── Filtered results
  └── No-results message (if zero matches)

[ Replay Confirm ]
  ├── Museum name + tour summary
  ├── Confirm / Cancel buttons
  └── Unavailable message (if museum removed)
```

## Data Wiring

### Sources

| Source | Type | Cap | Role |
|--------|------|-----|------|
| `first-tour-success.ts` | TourCompletion[] | 50 | Authoritative list, deletion |
| `visit-summary.ts` | VisitSummaryData[] | 20 | Rich data (questions, interests, highlights) |

### Merge Strategy

1. Primary: `TourCompletion[]` — used for list order and deletion
2. Enrichment: `VisitSummaryData[]` — matched by museumId + 5-minute date window
3. Fallback: completion % computed from stops when no rich data matched

## Search Implementation

| Feature | Implementation |
|---------|---------------|
| Museum name | Case-insensitive substring match |
| Date from | ISO / YYYY-MM-DD, inclusive |
| Date to | ISO / YYYY-MM-DD, inclusive (end-of-day) |
| Combined | Museum AND date filters stack |

### Search Examples

**Cycle 6** — Query: museum="-", from="2026-02-08T17:11:12.812Z", to="-"
  → 2/2 matches
  → First match: The Metropolitan Museum of Art (2026-02-11)

**Cycle 9** — Query: museum="-", from="2026-01-26T17:11:12.812Z", to="-"
  → 6/10 matches
  → First match: The Metropolitan Museum of Art (2026-02-11)

**Cycle 12** — Query: museum="-", from="2026-01-04T17:11:12.812Z", to="-"
  → 13/25 matches
  → First match: The Metropolitan Museum of Art (2026-02-11)

## Replay Validation

| Cycle | Museum | Replayable | Reason |
|-------|--------|-----------|--------|
| 5 | The Metropolitan Museum of Art | YES | Tour can be replayed with current museum data. |
| 6 | The Metropolitan Museum of Art | YES | Tour can be replayed with current museum data. |
| 6 | Musée du Louvre | YES | Tour can be replayed with current museum data. |
| 7 | The Metropolitan Museum of Art | YES | Tour can be replayed with current museum data. |
| 7 | Musée du Louvre | YES | Tour can be replayed with current museum data. |
| 8 | The Metropolitan Museum of Art | YES | Tour can be replayed with current museum data. |
| 8 | Musée du Louvre | YES | Tour can be replayed with current museum data. |
| 9 | The Metropolitan Museum of Art | YES | Tour can be replayed with current museum data. |
| 9 | Musée du Louvre | YES | Tour can be replayed with current museum data. |
| 10 | The Metropolitan Museum of Art | YES | Tour can be replayed with current museum data. |
| 10 | Musée du Louvre | YES | Tour can be replayed with current museum data. |
| 11 | The Metropolitan Museum of Art | YES | Tour can be replayed with current museum data. |
| 11 | Musée du Louvre | YES | Tour can be replayed with current museum data. |
| 12 | The Metropolitan Museum of Art | YES | Tour can be replayed with current museum data. |
| 12 | Musée du Louvre | YES | Tour can be replayed with current museum data. |

## Cap Messaging Gate

| History State | Cap Message | Severity | Gate Reason |
|--------------|-------------|----------|-------------|
| empty (EN) | HIDDEN | info | History is empty — cap message suppressed to avoid referenci |
| empty (ES) | HIDDEN | info | History is empty — cap message suppressed to avoid referenci |
| empty (HE) | HIDDEN | info | History is empty — cap message suppressed to avoid referenci |
| low (ES) | VISIBLE | info | 1/50 stored. History exists. |
| low (HE) | VISIBLE | info | 2/50 stored. History exists. |
| low (EN) | VISIBLE | info | 3/50 stored. History exists. |
| medium (ES) | VISIBLE | info | 20/50 stored. History exists. |
| medium (HE) | VISIBLE | info | 25/50 stored. History exists. |
| near-cap (EN) | VISIBLE | warning | Near cap (42/50). History exists. |
| near-cap (ES) | VISIBLE | warning | Near cap (44/50). History exists. |
| near-cap (HE) | VISIBLE | warning | Near cap (46/50). History exists. |
| at-cap (ES) | VISIBLE | critical | Storage at cap (50/50). History exists. |
| at-cap (HE) | VISIBLE | critical | Storage at cap (50/50). History exists. |
| at-cap (EN) | VISIBLE | critical | Storage at cap (50/50). History exists. |

## Results by Scenario

| Scenario | Cycles | Avg Entries | Naive HF | Opt HF | Tests |
|----------|--------|------------|----------|--------|-------|
| empty | 5 | 0 | 5 | 0 | 80/80 |
| few | 4 | 3 | 0 | 0 | 76/76 |
| moderate | 4 | 18 | 0 | 0 | 82/82 |
| near-cap | 5 | 45 | 0 | 0 | 101/101 |
| at-cap | 4 | 50 | 0 | 0 | 79/79 |
| search-miss | 2 | 15 | 0 | 0 | 44/44 |
| search-hit | 2 | 15 | 0 | 0 | 44/44 |
| replay | 4 | 8 | 0 | 0 | 79/79 |

## Tests by Category

| Category | Passed | Failed | Rate |
|----------|--------|--------|------|
| data-layer | 150 | 0 | 100% |
| cap-gate | 90 | 0 | 100% |
| hard-fail | 30 | 0 | 100% |
| ui-flow | 120 | 0 | 100% |
| localization | 90 | 0 | 100% |
| replay | 72 | 0 | 100% |
| search | 33 | 0 | 100% |

## Representative Cycle Details

### Cycle 1: empty (EN, 0 entries)

**Cap message**: HIDDEN (correctly gated)
**UI flow**: empty-state
**Hard Fail**: PASS

| Test | Status | Details |
|------|--------|---------|
| History page data has correct entry count | PASS | storedCount=0, entries.length=0 |
| hasHistory flag matches actual entry count | PASS | hasHistory=false, entries=0 |
| Cap state is correctly derived | PASS | storedCount=0, capState="empty" |
| All entries have valid IDs and museum names | PASS | 0 entries checked |
| Entries are sorted newest-first | PASS | 0-1 entries — trivially sorted |
| Cap message invisible when history is empty | PASS | Correctly hidden — no history |
| Cap message severity matches cap state | PASS | capState="empty", severity="info" |
| Cap message text is localized | PASS | Not visible — no text needed |
| HARD FAIL: No cap message references invisible history | PASS | No violations — cap messaging correctly gated |
| UI flow has at least one step | PASS | 1 steps: empty-state |
| Empty state shown only when no history | PASS | No history — empty state shown |
| History list shown only when history exists | PASS | No history — list not shown |
| Cap notice in flow only when near/at cap AND has history | PASS | capState="empty", hasCapStep=false |
| Cap copy is available for session language | PASS | Language: en, copy available: true |
| Empty state copy is localized | PASS | emptyState="No tours yet", emptyHint="Your completed tours w |
| Search placeholder is localized | PASS | placeholder="Search by museum or date…" |

### Cycle 5: few (ES, 1 entries)

**Cap message**: VISIBLE — "Su dispositivo almacena hasta 50 recorridos. Cuando se alcan…"
**UI flow**: history-list → history-search → history-detail → replay-confirm
**Hard Fail**: PASS

| Test | Status | Details |
|------|--------|---------|
| History page data has correct entry count | PASS | storedCount=1, entries.length=1 |
| hasHistory flag matches actual entry count | PASS | hasHistory=true, entries=1 |
| Cap state is correctly derived | PASS | storedCount=1, capState="low" |
| All entries have valid IDs and museum names | PASS | 1 entries checked |
| Entries are sorted newest-first | PASS | 0-1 entries — trivially sorted |
| Replay validation for The Metropolitan Museum of Art | PASS | replayable=true: Tour can be replayed with current museum da |
| Cap message invisible when history is empty | PASS | History exists (1 entries) — cap message visibility=true |
| Cap message severity matches cap state | PASS | capState="low", severity="info" |
| Cap message text is localized | PASS | Text: "Su dispositivo almacena hasta 50 recorridos. Cuando s |
| HARD FAIL: No cap message references invisible history | PASS | No violations — cap messaging correctly gated |
| UI flow has at least one step | PASS | 4 steps: history-list → history-search → history-detail → re |
| Empty state shown only when no history | PASS | History exists — no empty state |
| History list shown only when history exists | PASS | History exists — list shown |
| Cap notice in flow only when near/at cap AND has history | PASS | capState="low", hasCapStep=false |
| Cap copy is available for session language | PASS | Language: es, copy available: true |
| Empty state copy is localized | PASS | emptyState="Aún no hay recorridos", emptyHint="Sus recorrido |
| Search placeholder is localized | PASS | placeholder="Buscar por museo o fecha…" |

### Cycle 9: moderate (HE, 10 entries)

**Cap message**: VISIBLE — "המכשיר שלך שומר עד 50 סיורים. כשהמגבלה מגיעה, הסיור הישן ביו…"
**UI flow**: history-list → history-search → history-detail → replay-confirm
**Hard Fail**: PASS

| Test | Status | Details |
|------|--------|---------|
| History page data has correct entry count | PASS | storedCount=10, entries.length=10 |
| hasHistory flag matches actual entry count | PASS | hasHistory=true, entries=10 |
| Cap state is correctly derived | PASS | storedCount=10, capState="low" |
| All entries have valid IDs and museum names | PASS | 10 entries checked |
| Entries are sorted newest-first | PASS | Chronological order validated |
| Search results are subset of full history | PASS | 6/10 matched |
| Search by museum name filters correctly | PASS | No museum name filter applied |
| Search by date range filters correctly | PASS | Date range: 2026-01-26T17:11:12.812Z → ∞ |
| Replay validation for The Metropolitan Museum of Art | PASS | replayable=true: Tour can be replayed with current museum da |
| Replay validation for Musée du Louvre | PASS | replayable=true: Tour can be replayed with current museum da |
| Replay validation for Museo del Prado | PASS | replayable=true: Tour can be replayed with current museum da |
| Cap message invisible when history is empty | PASS | History exists (10 entries) — cap message visibility=true |
| Cap message severity matches cap state | PASS | capState="low", severity="info" |
| Cap message text is localized | PASS | Text: "המכשיר שלך שומר עד 50 סיורים. כשהמגבלה מגיעה, הסיור ה |
| HARD FAIL: No cap message references invisible history | PASS | No violations — cap messaging correctly gated |
| UI flow has at least one step | PASS | 4 steps: history-list → history-search → history-detail → re |
| Empty state shown only when no history | PASS | History exists — no empty state |
| History list shown only when history exists | PASS | History exists — list shown |
| Cap notice in flow only when near/at cap AND has history | PASS | capState="low", hasCapStep=false |
| Cap copy is available for session language | PASS | Language: he, copy available: true |
| Empty state copy is localized | PASS | emptyState="עדיין אין סיורים", emptyHint="הסיורים שהשלמת יופ |
| Search placeholder is localized | PASS | placeholder="חיפוש לפי מוזיאון או תאריך…" |

### Cycle 13: near-cap (EN, 42 entries)

**Cap message**: VISIBLE — "Your device stores up to 50 tours. Almost full — your oldest…"
**UI flow**: history-list → history-search → history-detail → replay-confirm → cap-notice
**Hard Fail**: PASS

| Test | Status | Details |
|------|--------|---------|
| History page data has correct entry count | PASS | storedCount=42, entries.length=42 |
| hasHistory flag matches actual entry count | PASS | hasHistory=true, entries=42 |
| Cap state is correctly derived | PASS | storedCount=42, capState="near-cap" |
| All entries have valid IDs and museum names | PASS | 42 entries checked |
| Entries are sorted newest-first | PASS | Chronological order validated |
| Replay validation for The Metropolitan Museum of Art | PASS | replayable=true: Tour can be replayed with current museum da |
| Replay validation for Musée du Louvre | PASS | replayable=true: Tour can be replayed with current museum da |
| Replay validation for Museo del Prado | PASS | replayable=true: Tour can be replayed with current museum da |
| Cap message invisible when history is empty | PASS | History exists (42 entries) — cap message visibility=true |
| Cap message severity matches cap state | PASS | capState="near-cap", severity="warning" |
| Cap message text is localized | PASS | Text: "Your device stores up to 50 tours. Almost full — your |
| HARD FAIL: No cap message references invisible history | PASS | No violations — cap messaging correctly gated |
| UI flow has at least one step | PASS | 5 steps: history-list → history-search → history-detail → re |
| Empty state shown only when no history | PASS | History exists — no empty state |
| History list shown only when history exists | PASS | History exists — list shown |
| Cap notice in flow only when near/at cap AND has history | PASS | capState="near-cap", hasCapStep=true |
| Cap copy is available for session language | PASS | Language: en, copy available: true |
| Empty state copy is localized | PASS | emptyState="No tours yet", emptyHint="Your completed tours w |
| Search placeholder is localized | PASS | placeholder="Search by museum or date…" |

### Cycle 17: at-cap (ES, 50 entries)

**Cap message**: VISIBLE — "Su dispositivo almacena hasta 50 recorridos. Almacenamiento …"
**UI flow**: history-list → history-search → history-detail → replay-confirm → cap-notice
**Hard Fail**: PASS

| Test | Status | Details |
|------|--------|---------|
| History page data has correct entry count | PASS | storedCount=50, entries.length=50 |
| hasHistory flag matches actual entry count | PASS | hasHistory=true, entries=50 |
| Cap state is correctly derived | PASS | storedCount=50, capState="at-cap" |
| All entries have valid IDs and museum names | PASS | 50 entries checked |
| Entries are sorted newest-first | PASS | Chronological order validated |
| Replay validation for The Metropolitan Museum of Art | PASS | replayable=true: Tour can be replayed with current museum da |
| Replay validation for Musée du Louvre | PASS | replayable=true: Tour can be replayed with current museum da |
| Replay validation for Museo del Prado | PASS | replayable=true: Tour can be replayed with current museum da |
| Cap message invisible when history is empty | PASS | History exists (50 entries) — cap message visibility=true |
| Cap message severity matches cap state | PASS | capState="at-cap", severity="critical" |
| Cap message text is localized | PASS | Text: "Su dispositivo almacena hasta 50 recorridos. Almacena |
| HARD FAIL: No cap message references invisible history | PASS | No violations — cap messaging correctly gated |
| UI flow has at least one step | PASS | 5 steps: history-list → history-search → history-detail → re |
| Empty state shown only when no history | PASS | History exists — no empty state |
| History list shown only when history exists | PASS | History exists — list shown |
| Cap notice in flow only when near/at cap AND has history | PASS | capState="at-cap", hasCapStep=true |
| Cap copy is available for session language | PASS | Language: es, copy available: true |
| Empty state copy is localized | PASS | emptyState="Aún no hay recorridos", emptyHint="Sus recorrido |
| Search placeholder is localized | PASS | placeholder="Buscar por museo o fecha…" |

### Cycle 21: search-miss (HE, 15 entries)

**Cap message**: VISIBLE — "המכשיר שלך שומר עד 50 סיורים. כשהמגבלה מגיעה, הסיור הישן ביו…"
**UI flow**: history-list → history-search → history-detail → replay-confirm
**Hard Fail**: PASS

| Test | Status | Details |
|------|--------|---------|
| History page data has correct entry count | PASS | storedCount=15, entries.length=15 |
| hasHistory flag matches actual entry count | PASS | hasHistory=true, entries=15 |
| Cap state is correctly derived | PASS | storedCount=15, capState="low" |
| All entries have valid IDs and museum names | PASS | 15 entries checked |
| Entries are sorted newest-first | PASS | Chronological order validated |
| Search results are subset of full history | PASS | 0/15 matched |
| Search by museum name filters correctly | PASS | All 0 results contain "Nonexistent Gallery XYZ" |
| Search by date range filters correctly | PASS | Date range: ∞ → ∞ |
| Replay validation for The Metropolitan Museum of Art | PASS | replayable=true: Tour can be replayed with current museum da |
| Replay validation for Musée du Louvre | PASS | replayable=true: Tour can be replayed with current museum da |
| Replay validation for Museo del Prado | PASS | replayable=true: Tour can be replayed with current museum da |
| Cap message invisible when history is empty | PASS | History exists (15 entries) — cap message visibility=true |
| Cap message severity matches cap state | PASS | capState="low", severity="info" |
| Cap message text is localized | PASS | Text: "המכשיר שלך שומר עד 50 סיורים. כשהמגבלה מגיעה, הסיור ה |
| HARD FAIL: No cap message references invisible history | PASS | No violations — cap messaging correctly gated |
| UI flow has at least one step | PASS | 4 steps: history-list → history-search → history-detail → re |
| Empty state shown only when no history | PASS | History exists — no empty state |
| History list shown only when history exists | PASS | History exists — list shown |
| Cap notice in flow only when near/at cap AND has history | PASS | capState="low", hasCapStep=false |
| Cap copy is available for session language | PASS | Language: he, copy available: true |
| Empty state copy is localized | PASS | emptyState="עדיין אין סיורים", emptyHint="הסיורים שהשלמת יופ |
| Search placeholder is localized | PASS | placeholder="חיפוש לפי מוזיאון או תאריך…" |

### Cycle 22: search-hit (EN, 15 entries)

**Cap message**: VISIBLE — "Your device stores up to 50 tours. When the limit is reached…"
**UI flow**: history-list → history-search → history-detail → replay-confirm
**Hard Fail**: PASS

| Test | Status | Details |
|------|--------|---------|
| History page data has correct entry count | PASS | storedCount=15, entries.length=15 |
| hasHistory flag matches actual entry count | PASS | hasHistory=true, entries=15 |
| Cap state is correctly derived | PASS | storedCount=15, capState="low" |
| All entries have valid IDs and museum names | PASS | 15 entries checked |
| Entries are sorted newest-first | PASS | Chronological order validated |
| Search results are subset of full history | PASS | 2/15 matched |
| Search by museum name filters correctly | PASS | All 2 results contain "Metropolitan" |
| Search by date range filters correctly | PASS | Date range: ∞ → ∞ |
| Replay validation for The Metropolitan Museum of Art | PASS | replayable=true: Tour can be replayed with current museum da |
| Replay validation for Musée du Louvre | PASS | replayable=true: Tour can be replayed with current museum da |
| Replay validation for Museo del Prado | PASS | replayable=true: Tour can be replayed with current museum da |
| Cap message invisible when history is empty | PASS | History exists (15 entries) — cap message visibility=true |
| Cap message severity matches cap state | PASS | capState="low", severity="info" |
| Cap message text is localized | PASS | Text: "Your device stores up to 50 tours. When the limit is  |
| HARD FAIL: No cap message references invisible history | PASS | No violations — cap messaging correctly gated |
| UI flow has at least one step | PASS | 4 steps: history-list → history-search → history-detail → re |
| Empty state shown only when no history | PASS | History exists — no empty state |
| History list shown only when history exists | PASS | History exists — list shown |
| Cap notice in flow only when near/at cap AND has history | PASS | capState="low", hasCapStep=false |
| Cap copy is available for session language | PASS | Language: en, copy available: true |
| Empty state copy is localized | PASS | emptyState="No tours yet", emptyHint="Your completed tours w |
| Search placeholder is localized | PASS | placeholder="Search by museum or date…" |

### Cycle 25: replay (EN, 8 entries)

**Cap message**: VISIBLE — "Your device stores up to 50 tours. When the limit is reached…"
**UI flow**: history-list → history-search → history-detail → replay-confirm
**Hard Fail**: PASS

| Test | Status | Details |
|------|--------|---------|
| History page data has correct entry count | PASS | storedCount=9, entries.length=9 |
| hasHistory flag matches actual entry count | PASS | hasHistory=true, entries=9 |
| Cap state is correctly derived | PASS | storedCount=9, capState="low" |
| All entries have valid IDs and museum names | PASS | 9 entries checked |
| Entries are sorted newest-first | PASS | Chronological order validated |
| Replay validation for Phantom Museum (Removed) | PASS | replayable=false: Museum data no longer available — museum m |
| Replay validation for The Metropolitan Museum of Art | PASS | replayable=true: Tour can be replayed with current museum da |
| Replay validation for Musée du Louvre | PASS | replayable=true: Tour can be replayed with current museum da |
| Cap message invisible when history is empty | PASS | History exists (9 entries) — cap message visibility=true |
| Cap message severity matches cap state | PASS | capState="low", severity="info" |
| Cap message text is localized | PASS | Text: "Your device stores up to 50 tours. When the limit is  |
| HARD FAIL: No cap message references invisible history | PASS | No violations — cap messaging correctly gated |
| UI flow has at least one step | PASS | 4 steps: history-list → history-search → history-detail → re |
| Empty state shown only when no history | PASS | History exists — no empty state |
| History list shown only when history exists | PASS | History exists — list shown |
| Cap notice in flow only when near/at cap AND has history | PASS | capState="low", hasCapStep=false |
| Cap copy is available for session language | PASS | Language: en, copy available: true |
| Empty state copy is localized | PASS | emptyState="No tours yet", emptyHint="Your completed tours w |
| Search placeholder is localized | PASS | placeholder="Search by museum or date…" |

## Cycle-by-Cycle Summary

| Cycle | Lang | Scenario | Entries | Cap | Tests | Naive HF | HF |
|-------|------|----------|---------|-----|-------|----------|-----|
| 1 | EN | empty | 0 | HIDE | 16/16 | FAIL | PASS |
| 2 | ES | empty | 0 | HIDE | 16/16 | FAIL | PASS |
| 3 | HE | empty | 0 | HIDE | 16/16 | FAIL | PASS |
| 4 | EN | empty | 0 | HIDE | 16/16 | FAIL | PASS |
| 5 | ES | few | 1 | SHOW | 17/17 | ok | PASS |
| 6 | HE | few | 2 | SHOW | 21/21 | ok | PASS |
| 7 | EN | few | 3 | SHOW | 19/19 | ok | PASS |
| 8 | ES | few | 4 | SHOW | 19/19 | ok | PASS |
| 9 | HE | moderate | 10 | SHOW | 22/22 | ok | PASS |
| 10 | EN | moderate | 15 | SHOW | 19/19 | ok | PASS |
| 11 | ES | moderate | 20 | SHOW | 19/19 | ok | PASS |
| 12 | HE | moderate | 25 | SHOW | 22/22 | ok | PASS |
| 13 | EN | near-cap | 42 | SHOW | 19/19 | ok | PASS |
| 14 | ES | near-cap | 44 | SHOW | 19/19 | ok | PASS |
| 15 | HE | near-cap | 46 | SHOW | 22/22 | ok | PASS |
| 16 | EN | near-cap | 48 | SHOW | 19/19 | ok | PASS |
| 17 | ES | at-cap | 50 | SHOW | 19/19 | ok | PASS |
| 18 | HE | at-cap | 50 | SHOW | 22/22 | ok | PASS |
| 19 | EN | at-cap | 50 | SHOW | 19/19 | ok | PASS |
| 20 | ES | at-cap | 50 | SHOW | 19/19 | ok | PASS |
| 21 | HE | search-miss | 15 | SHOW | 22/22 | ok | PASS |
| 22 | EN | search-hit | 15 | SHOW | 22/22 | ok | PASS |
| 23 | ES | search-miss | 15 | SHOW | 22/22 | ok | PASS |
| 24 | HE | search-hit | 15 | SHOW | 22/22 | ok | PASS |
| 25 | EN | replay | 8 | SHOW | 19/19 | ok | PASS |
| 26 | ES | replay | 8 | SHOW | 19/19 | ok | PASS |
| 27 | HE | replay | 8 | SHOW | 22/22 | ok | PASS |
| 28 | EN | replay | 8 | SHOW | 19/19 | ok | PASS |
| 29 | HE | empty | 0 | HIDE | 16/16 | FAIL | PASS |
| 30 | ES | near-cap | 45 | SHOW | 22/22 | ok | PASS |

---
*Generated: 2026-02-11T17:11:12.816Z*