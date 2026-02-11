# Agent P17: Error States & Recovery UX — 30-Cycle Report

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | 30 |
| Acceptance tests run | 420 |
| Tests passed | 420 |
| Tests failed | 0 |
| Empty-UI errors (BEFORE) | 9 |
| Empty-UI errors (AFTER) | 0 |
| **Hard Fail** | **PASS ✅** |

## Hard Fail: Empty UI on Error

**PASS**: Every error state renders visible, actionable content. No blank screens.
The naive (BEFORE) system had **9** empty-UI violations where users saw blank error screens.
The optimized system guarantees: heading + body + retry + back for every error location × failure type × language.

## Error Components

### Start Page Errors

| Location | Heading (EN) | Retry | Back |
|----------|-------------|-------|------|
| start-museum-list | Couldn't load museum list | Try again | Search instead |
| start-museum-search | Search isn't responding | Try again | Use featured list |
| start-preflight | Couldn't verify museum data | Try again | Pick a different museum |
| start-tour-build | Tour could not be created | Try again | Back to start |

### Visit Page Errors

| Location | Heading (EN) | Retry | Back |
|----------|-------------|-------|------|
| visit-load | Couldn't load your tour | Try again | Back to start |
| visit-generation | Tour generation failed | Try again | Pick a different museum |
| visit-audio | Voice guide can't play | Retry audio | Continue reading |
| visit-qa | Couldn't get an answer | Try again | Continue tour |

### Generic Errors

| Location | Heading (EN) | Retry | Back |
|----------|-------------|-------|------|
| generic-network | You're offline | Try again | Back to start |
| generic-not-found | Wrong turn | Try again | Back to start |
| generic-rate-limit | Taking a breather | Try again | Back to start |
| generic-unknown | Something went sideways | Try again | Back to start |

## Localized Copy Samples

### EN

**Heading**: Tour could not be created
**Body**: We hit a snag pulling together the stops. This is usually a temporary issue on our side.
**Steps**:
  Tap "Try again" — a second attempt often succeeds.
  If you picked a long tour, try a shorter one (fewer stops = simpler route).
  Offline? You'll need a connection for the first load.
**Retry**: Try again | **Back**: Back to start

### ES

**Heading**: No se pudo crear el recorrido
**Body**: Tuvimos un problema al preparar las paradas. Es un problema temporal de nuestro lado.
**Steps**:
  Pulsa "Intentar de nuevo" — el segundo intento suele funcionar.
  Si elegiste un recorrido largo, prueba uno más corto.
  ¿Sin conexión? Necesitas internet para la primera carga.
**Retry**: Intentar de nuevo | **Back**: Volver al inicio

### HE

**Heading**: לא ניתן ליצור את הסיור
**Body**: נתקענו בהכנת התחנות. זו בעיה זמנית מצדנו.
**Steps**:
  לחץ "נסה שוב" — הניסיון השני בדרך כלל מצליח.
  בחרת סיור ארוך? נסה סיור קצר יותר.
  אין חיבור? צריך אינטרנט לטעינה הראשונה.
**Retry**: נסה שוב | **Back**: חזרה לדף הבית

## Before/After Examples

### Cycle 1: start-museum-list (EN, network-timeout)

**BEFORE (Naive)**:
- Heading: (empty)
- Body: (empty)
- Retry: NONE
- Empty UI: **YES** ❌

**AFTER (Optimized)**:
- Heading: "Couldn't load museum list"
- Body: "The museum list couldn't be fetched right now. This usually …"
- Retry: Try again
- Steps: 3
- Empty UI: no ✅

### Cycle 5: start-museum-list (ES, network-offline)

**BEFORE (Naive)**:
- Heading: (empty)
- Body: (empty)
- Retry: NONE
- Empty UI: **YES** ❌

**AFTER (Optimized)**:
- Heading: "No se pudo cargar la lista de museos"
- Body: "La lista de museos no se pudo obtener ahora. Probablemente l…"
- Retry: Intentar de nuevo
- Steps: 3
- Empty UI: no ✅

### Cycle 9: start-museum-list (HE, server-500)

**BEFORE (Naive)**:
- Heading: (empty)
- Body: (empty)
- Retry: NONE
- Empty UI: **YES** ❌

**AFTER (Optimized)**:
- Heading: "לא ניתן לטעון את רשימת המוזיאונים"
- Body: "רשימת המוזיאונים לא נטענה כרגע. כנראה שהחיבור נקטע לרגע.…"
- Retry: נסה שוב
- Steps: 3
- Empty UI: no ✅

### Cycle 13: visit-load (EN, server-500)

**BEFORE (Naive)**:
- Heading: (empty)
- Body: (empty)
- Retry: NONE
- Empty UI: **YES** ❌

**AFTER (Optimized)**:
- Heading: "Couldn't load your tour"
- Body: "The tour data didn't come through. Your preferences are save…"
- Retry: Try again
- Steps: 2
- Empty UI: no ✅

## Results by Location

| Location | Cycles | Naive Empty-UI | Opt Empty-UI | Tests |
|----------|--------|---------------|-------------|-------|
| start-museum-list | 4 | 4 | 0 | 56/56 |
| start-museum-search | 3 | 0 | 0 | 42/42 |
| start-preflight | 3 | 0 | 0 | 42/42 |
| start-tour-build | 3 | 0 | 0 | 42/42 |
| visit-load | 3 | 3 | 0 | 42/42 |
| visit-generation | 3 | 0 | 0 | 42/42 |
| visit-audio | 2 | 0 | 0 | 28/28 |
| visit-qa | 2 | 2 | 0 | 28/28 |
| generic-network | 2 | 0 | 0 | 28/28 |
| generic-not-found | 1 | 0 | 0 | 14/14 |
| generic-rate-limit | 2 | 0 | 0 | 28/28 |
| generic-unknown | 2 | 0 | 0 | 28/28 |

## Tests by Category

| Category | Passed | Failed | Rate |
|----------|--------|--------|------|
| visibility | 90 | 0 | 100% |
| content | 120 | 0 | 100% |
| recovery | 90 | 0 | 100% |
| localization | 90 | 0 | 100% |
| hard-fail | 30 | 0 | 100% |

## Cycle-by-Cycle Summary

| Cycle | Lang | Location | Failure | Tests | Naive HF | HF |
|-------|------|----------|---------|-------|----------|-----|
| 1 | EN | start-museum-list | network-timeout | 14/14 | FAIL | PASS |
| 2 | ES | start-museum-search | network-offline | 14/14 | ok | PASS |
| 3 | HE | start-preflight | server-500 | 14/14 | ok | PASS |
| 4 | EN | start-tour-build | network-timeout | 14/14 | ok | PASS |
| 5 | ES | start-museum-list | network-offline | 14/14 | FAIL | PASS |
| 6 | HE | start-museum-search | server-500 | 14/14 | ok | PASS |
| 7 | EN | start-preflight | network-timeout | 14/14 | ok | PASS |
| 8 | ES | start-tour-build | network-offline | 14/14 | ok | PASS |
| 9 | HE | start-museum-list | server-500 | 14/14 | FAIL | PASS |
| 10 | EN | start-museum-search | network-timeout | 14/14 | ok | PASS |
| 11 | ES | start-preflight | network-offline | 14/14 | ok | PASS |
| 12 | HE | start-tour-build | server-500 | 14/14 | ok | PASS |
| 13 | EN | visit-load | server-500 | 14/14 | FAIL | PASS |
| 14 | ES | visit-generation | pipeline-crash | 14/14 | ok | PASS |
| 15 | HE | visit-audio | tts-unavailable | 14/14 | ok | PASS |
| 16 | EN | visit-qa | network-offline | 14/14 | FAIL | PASS |
| 17 | ES | visit-load | malformed-response | 14/14 | FAIL | PASS |
| 18 | HE | visit-generation | empty-response | 14/14 | ok | PASS |
| 19 | EN | visit-audio | server-502 | 14/14 | ok | PASS |
| 20 | ES | visit-qa | server-503 | 14/14 | FAIL | PASS |
| 21 | HE | generic-network | network-offline | 14/14 | ok | PASS |
| 22 | EN | generic-not-found | museum-not-found | 14/14 | ok | PASS |
| 23 | ES | generic-rate-limit | rate-limit-429 | 14/14 | ok | PASS |
| 24 | HE | generic-unknown | server-500 | 14/14 | ok | PASS |
| 25 | EN | generic-network | network-timeout | 14/14 | ok | PASS |
| 26 | ES | generic-rate-limit | auth-401 | 14/14 | ok | PASS |
| 27 | HE | start-museum-list | network-offline | 14/14 | FAIL | PASS |
| 28 | HE | visit-generation | pipeline-crash | 14/14 | ok | PASS |
| 29 | ES | visit-load | empty-response | 14/14 | FAIL | PASS |
| 30 | EN | generic-unknown | server-503 | 14/14 | ok | PASS |

---
*Generated: 2026-02-11T17:17:30.422Z*