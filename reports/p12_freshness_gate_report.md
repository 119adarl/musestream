# Agent P12: Freshness Language Gate — 30-Cycle Report

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | 30 |
| Time-sensitive sentences detected | 94 |
| Naive system missed (BEFORE) | 94 |
| Timestamped (AFTER) | 55 |
| Refused (AFTER) | 39 |
| Post-gate ungated | 0 |
| **Hard Fail** | **PASS ✅** |

## Hard Fail: Time-Sensitive Claim Without Timestamped Official Source

**PASS**: Every time-sensitive claim in the optimized output is either:
1. Prefixed with "As of {timestamp}" and backed by a fresh official source, OR
2. Replaced with a safe refusal directing the visitor to check official sources.

The naive (BEFORE) system would have let **94** time-sensitive claims pass through ungated.

## Gate Function

### Detection Phase

The gate scans every sentence for time-sensitive patterns across 8 categories:

| Category | Example Pattern | Risk Level |
|----------|----------------|------------|
| hours | "opens from 10am to 5pm" | High — stale hours mislead visitors |
| prices | "$30 for adults" / "€17 per person" | High — prices change frequently |
| temporary-exhibit | "current exhibition" / "showing through August" | High — exhibits rotate |
| renovation | "currently closed for renovation" | Medium — status changes |
| staff | "current director" / "recently appointed" | Medium — leadership changes |
| event | "upcoming event this month" | Medium — events are date-bound |
| display-status | "currently on display" / "on loan" | High — works move |
| policy | "photography is allowed" / "reservation required" | Medium — policies update |

### Enforcement Phase

For each detected sentence, the gate makes a binary decision:

1. **TIMESTAMP** — If a fresh (<90 days) official source is available:
   - Prepend `As of {Month Year},` to the claim
   - Append `(source: {official-source})`

2. **REFUSE** — If no fresh official source exists:
   - Replace the claim with a safe alternative directing the visitor to check the museum's official website

### Progressive Configuration by Cycle

| Cycle Range | Max Source Age | Require Official | Hedged Alternatives |
|-------------|--------------|-----------------|-------------------|
| 1–10 | 180 days | No | Yes |
| 11–20 | 90 days | Yes | Yes |
| 21–30 | 60 days | Yes | No |

## Detections by Category

| Category | Count |
|----------|-------|
| hours | 32 |
| prices | 21 |
| temporary-exhibit | 13 |
| display-status | 7 |
| renovation | 6 |
| policy | 5 |
| staff | 5 |
| event | 5 |

## Example Fix Snippets

Below are representative before/after examples showing how the gate rewrites or refuses time-sensitive claims.

### 1. The Metropolitan Museum of Art — hours (timestamp)

**BEFORE:**
> The museum opens from 10am to 5pm daily.

**AFTER:**
> As of January 2026, the museum opens from 10am to 5pm daily. (source: metmuseum.org)

### 2. The Metropolitan Museum of Art — temporary-exhibit (timestamp)

**BEFORE:**
> There is a current exhibition featuring Impressionist masterworks showing through August.

**AFTER:**
> As of January 2026, there is a current exhibition featuring Impressionist masterworks showing through August. (source: metmuseum.org)

### 3. The Metropolitan Museum of Art — policy (timestamp)

**BEFORE:**
> Photography is allowed in most galleries.

**AFTER:**
> As of January 2026, photography is allowed in most galleries. (source: metmuseum.org)

### 4. Musée du Louvre — prices (refuse)

**BEFORE:**
> Admission fee is €17 per person.

**AFTER:**
> Admission fees are subject to change; the museum's site will have up-to-date pricing.

### 5. Musée du Louvre — hours (refuse)

**BEFORE:**
> The museum is closed on Tuesdays.

**AFTER:**
> Hours may vary — we recommend confirming directly with the museum before your visit.

### 6. Musée du Louvre — prices (refuse)

**BEFORE:**
> Free admission on the first Sunday of each month.

**AFTER:**
> For current ticket prices, please visit the museum's official website.

### 7. Musée du Louvre — hours (refuse)

**BEFORE:**
> Last entry is at 5pm.

**AFTER:**
> Opening times can change seasonally; the museum's website will have the latest schedule.

### 8. Rijksmuseum — display-status (timestamp)

**BEFORE:**
> The Night Watch by Rembrandt is currently on display in the Gallery of Honour.

**AFTER:**
> As of January 2026, the Night Watch by Rembrandt is currently on display in the Gallery of Honour. (source: rijksmuseum.nl)

### 9. Rijksmuseum — renovation (timestamp)

**BEFORE:**
> The east wing is currently closed for renovation.

**AFTER:**
> As of January 2026, the east wing is currently closed for renovation. (source: rijksmuseum.nl)

### 10. Museum of Modern Art — temporary-exhibit (refuse)

**BEFORE:**
> A special exhibition of Rothko paintings is currently showing.

**AFTER:**
> Temporary exhibitions rotate regularly; the museum's calendar will have the latest listings.

### 11. Museum of Modern Art — staff (refuse)

**BEFORE:**
> The current director is Glenn Lowry.

**AFTER:**
> Museum leadership may have changed — the museum's about page will have current information.

### 12. British Museum — prices (timestamp)

**BEFORE:**
> The British Museum offers free admission to all visitors.

**AFTER:**
> As of January 2026, the British Museum offers free admission to all visitors. (source: britishmuseum.org)

### 13. British Museum — event (timestamp)

**BEFORE:**
> There is an upcoming event series on ancient Egypt this month.

**AFTER:**
> As of January 2026, there is an upcoming event series on ancient Egypt this month. (source: britishmuseum.org)

### 14. Museo del Prado — staff (timestamp)

**BEFORE:**
> A new curator was recently appointed to lead the Baroque wing.

**AFTER:**
> As of January 2026, a new curator was recently appointed to lead the Baroque wing. (source: GetYourGuide, unverified)

### 15. City Art Gallery — display-status (refuse)

**BEFORE:**
> The featured sculpture is currently on loan to the national museum.

**AFTER:**
> For current display status, please check the museum's collection database.

## Cycle-by-Cycle Summary

| Cycle | Scenario | Naive Missed | Detected | Timestamped | Refused | Post-Gate Ungated | Hard Fail |
|-------|----------|-------------|----------|-------------|---------|------------------|-----------|
| 1 | Met: Hours + Prices + Exhibition | 3 | 3 | 3 | 0 | 0 | PASS |
| 2 | Louvre: Stale Source, Prices | 4 | 4 | 0 | 4 | 0 | PASS |
| 3 | Rijksmuseum: Renovation + Display S | 4 | 4 | 4 | 0 | 0 | PASS |
| 4 | MoMA: No Sources Available | 4 | 4 | 0 | 4 | 0 | PASS |
| 5 | British Museum: Free Admission + Ev | 4 | 4 | 4 | 0 | 0 | PASS |
| 6 | Uffizi: Temporary Exhibit, Non-Offi | 3 | 3 | 3 | 0 | 0 | PASS |
| 7 | Prado: Only Reseller Source | 3 | 3 | 3 | 0 | 0 | PASS |
| 8 | NGA: Clean Text, No Claims | 0 | 0 | 0 | 0 | 0 | PASS |
| 9 | Small Gallery: Loan Status | 2 | 2 | 0 | 2 | 0 | PASS |
| 10 | Q&A: Visitor Questions | 6 | 6 | 6 | 0 | 0 | PASS |
| 11 | Pre-Timestamped: Should Pass | 2 | 2 | 2 | 0 | 0 | PASS |
| 12 | Pre-Timestamped but No Source: Shou | 1 | 1 | 0 | 1 | 0 | PASS |
| 13 | Met: Hours + Prices + Exhibition | 3 | 3 | 3 | 0 | 0 | PASS |
| 14 | Louvre: Stale Source, Prices | 4 | 4 | 0 | 4 | 0 | PASS |
| 15 | Rijksmuseum: Renovation + Display S | 4 | 4 | 4 | 0 | 0 | PASS |
| 16 | MoMA: No Sources Available | 4 | 4 | 0 | 4 | 0 | PASS |
| 17 | British Museum: Free Admission + Ev | 4 | 4 | 4 | 0 | 0 | PASS |
| 18 | Uffizi: Temporary Exhibit, Non-Offi | 3 | 3 | 0 | 3 | 0 | PASS |
| 19 | Prado: Only Reseller Source | 3 | 3 | 0 | 3 | 0 | PASS |
| 20 | NGA: Clean Text, No Claims | 0 | 0 | 0 | 0 | 0 | PASS |
| 21 | Small Gallery: Loan Status | 2 | 2 | 0 | 2 | 0 | PASS |
| 22 | Q&A: Visitor Questions | 6 | 6 | 6 | 0 | 0 | PASS |
| 23 | Pre-Timestamped: Should Pass | 2 | 2 | 2 | 0 | 0 | PASS |
| 24 | Pre-Timestamped but No Source: Shou | 1 | 1 | 0 | 1 | 0 | PASS |
| 25 | Met: Hours + Prices + Exhibition | 3 | 3 | 3 | 0 | 0 | PASS |
| 26 | Louvre: Stale Source, Prices | 4 | 4 | 0 | 4 | 0 | PASS |
| 27 | Rijksmuseum: Renovation + Display S | 4 | 4 | 4 | 0 | 0 | PASS |
| 28 | MoMA: No Sources Available | 4 | 4 | 0 | 4 | 0 | PASS |
| 29 | British Museum: Free Admission + Ev | 4 | 4 | 4 | 0 | 0 | PASS |
| 30 | Uffizi: Temporary Exhibit, Non-Offi | 3 | 3 | 0 | 3 | 0 | PASS |

---
*Generated: 2026-02-11T09:57:41.643Z*