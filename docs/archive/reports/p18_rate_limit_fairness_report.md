# P18: Rate Limit Fairness — Optimization Report

## Hard Fail Status

| System | Lockout Violations | Status |
|--------|-------------------|--------|
| Naive (pre-P18) | 21/30 cycles | ❌ FAIL |
| Optimized (P18) | 0/30 cycles | ✅ PASS |

## System Failure Fairness

| Metric | Naive | Optimized |
|--------|-------|-----------|
| System failures unfairly counted | 100 | 0 |
| System failures correctly excluded | — | 100 |

## Test Results

| Total Tests | Passed | Failed | Pass Rate |
|-------------|--------|--------|-----------|
| 420 | 420 | 0 | 100.0% |

### Category Breakdown

| Category | Passed | Total | Rate |
|----------|--------|-------|------|
| fairness | 90 | 90 | 100.0% |
| cooldown-display | 150 | 150 | 100.0% |
| try-again | 90 | 90 | 100.0% |
| localization | 60 | 60 | 100.0% |
| hard-fail | 30 | 30 | 100.0% |

## Cycle Details

| Cycle | Endpoint | Scenario | Lang | Tests | Budget Used | Sys Excluded | Sys Counted | HF | Naive HF |
|-------|----------|----------|------|-------|------------|-------------|-------------|-----|----------|
| 1 | tour-gen | all-success | en | 14/14 | 8/10 | 0 | 0 | ✅ | ✅ |
| 2 | tts | all-system-fail | es | 14/14 | 0/60 | 8 | 0 | ✅ | ❌ |
| 3 | qa | mixed | he | 14/14 | 6/30 | 4 | 0 | ✅ | ❌ |
| 4 | scan | burst-then-fail | en | 14/14 | 20/20 | 5 | 0 | ✅ | ❌ |
| 5 | tts-budget | fail-then-success | es | 14/14 | 3/100 | 5 | 0 | ✅ | ❌ |
| 6 | general | already-limited | he | 14/14 | 120/120 | 0 | 0 | ✅ | ✅ |
| 7 | tour-gen | edge-budget | en | 14/14 | 10/10 | 1 | 0 | ✅ | ❌ |
| 8 | tts | all-success | es | 14/14 | 8/60 | 0 | 0 | ✅ | ✅ |
| 9 | qa | all-system-fail | he | 14/14 | 0/30 | 8 | 0 | ✅ | ❌ |
| 10 | scan | mixed | en | 14/14 | 6/20 | 4 | 0 | ✅ | ❌ |
| 11 | tts-budget | burst-then-fail | es | 14/14 | 100/100 | 5 | 0 | ✅ | ❌ |
| 12 | general | fail-then-success | he | 14/14 | 3/120 | 5 | 0 | ✅ | ❌ |
| 13 | tour-gen | already-limited | en | 14/14 | 10/10 | 0 | 0 | ✅ | ✅ |
| 14 | tts | edge-budget | es | 14/14 | 60/60 | 1 | 0 | ✅ | ❌ |
| 15 | qa | all-success | he | 14/14 | 8/30 | 0 | 0 | ✅ | ✅ |
| 16 | scan | all-system-fail | en | 14/14 | 0/20 | 8 | 0 | ✅ | ❌ |
| 17 | tts-budget | mixed | es | 14/14 | 6/100 | 4 | 0 | ✅ | ❌ |
| 18 | general | burst-then-fail | he | 14/14 | 120/120 | 5 | 0 | ✅ | ❌ |
| 19 | tour-gen | fail-then-success | en | 14/14 | 3/10 | 5 | 0 | ✅ | ❌ |
| 20 | tts | already-limited | es | 14/14 | 60/60 | 0 | 0 | ✅ | ✅ |
| 21 | qa | edge-budget | he | 14/14 | 30/30 | 1 | 0 | ✅ | ❌ |
| 22 | scan | all-success | en | 14/14 | 8/20 | 0 | 0 | ✅ | ✅ |
| 23 | tts-budget | all-system-fail | es | 14/14 | 0/100 | 8 | 0 | ✅ | ❌ |
| 24 | general | mixed | he | 14/14 | 6/120 | 4 | 0 | ✅ | ❌ |
| 25 | tour-gen | burst-then-fail | en | 14/14 | 10/10 | 5 | 0 | ✅ | ❌ |
| 26 | tts | fail-then-success | es | 14/14 | 3/60 | 5 | 0 | ✅ | ❌ |
| 27 | qa | already-limited | he | 14/14 | 30/30 | 0 | 0 | ✅ | ✅ |
| 28 | scan | edge-budget | en | 14/14 | 20/20 | 1 | 0 | ✅ | ❌ |
| 29 | tts-budget | all-success | es | 14/14 | 8/100 | 0 | 0 | ✅ | ✅ |
| 30 | general | all-system-fail | he | 14/14 | 0/120 | 8 | 0 | ✅ | ❌ |

## Example: System Failure Fairness

### Cycle 2: tts / all-system-fail / es

**Before (Naive):**
```
Events: 8 (all system failures)
Tickets committed: 8 (UNFAIR — should be 0)
Budget remaining: 52/60
System failures counted: 8
User locked out? No
Lockout explained? NO — HARD FAIL
```

**After (Optimized):**
```
Events: 8 (all system failures)
Tickets committed: 0 (FAIR — system failures excluded)
Budget remaining: 60/60
System failures excluded: 8
User locked out? No
Lockout explained? N/A (not locked out)
```

## Example: Cooldown Display

### Cycle 4: scan / burst-then-fail / en

```
Title: "Scanner is resting"
Explanation: "You've scanned many labels — impressive! A brief cooldown. Scan failures from our side don't count against your limit."
Still works: "You can still ask questions or continue the tour."
Countdown: "Scanning resumes in 10m 0s"
Retry button: "Scan again"
Remaining: 600s
```

## Example: Try-Again Flow

### Cycle 4: scan / burst-then-fail

```
Retry available: true
Auto-retry on expiry: true
Manual retry: true
Timeline explanation: true
Flow complete: true
```

## Naive Lockout Examples (Hard Fail Violations)

### Cycle 2: tts / all-system-fail

```
VIOLATION: 8 system-caused failure(s) were unfairly counted toward user budget.
Budget: 8/60 committed
System failures unfairly counted: 8
```

### Cycle 3: qa / mixed

```
VIOLATION: 4 system-caused failure(s) were unfairly counted toward user budget.
Budget: 10/30 committed
System failures unfairly counted: 4
```

### Cycle 4: scan / burst-then-fail

```
VIOLATION: 5 system-caused failure(s) were unfairly counted toward user budget.
Budget: 25/20 committed
System failures unfairly counted: 5
```

### Cycle 5: tts-budget / fail-then-success

```
VIOLATION: 5 system-caused failure(s) were unfairly counted toward user budget.
Budget: 8/100 committed
System failures unfairly counted: 5
```

### Cycle 7: tour-gen / edge-budget

```
VIOLATION: 1 system-caused failure(s) were unfairly counted toward user budget.
Budget: 11/10 committed
System failures unfairly counted: 1
```

## Limiter Logic Changes Summary

### Core Principle (Already in `rate-limit.ts`)
The ticket system commits timestamps ONLY on success. P18 validates this.

### New: `rate-limit-fairness.ts`
- `isSystemCausedFailure()` — Classifies 8 failure types as system-caused
- `computeBudgetState()` — Computes budget from events, tracking violations
- `buildCooldownDisplay()` — Generates localized cooldown UI with EN/ES/HE copy
- `validateTryAgainFlow()` — Ensures retry + timeline + auto-retry exist
- `detectLockoutViolation()` — Hard Fail: detects unexplained lockouts
- `runFairnessTests()` — 14-test suite across 5 categories

### UI Display Wiring
- `RateLimitBanner` component shows live countdown (already exists)
- `CooldownDisplay` provides structured data for any UI surface
- Retry labels are localized per endpoint and language
- `stillWorks` message tells the user what functionality remains
