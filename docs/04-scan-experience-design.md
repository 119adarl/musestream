# End-to-End Scan Experience Design

**Components:** `scan-button.tsx` (OCR label scanning), `qr-anchor-scanner.tsx` (QR location anchoring), `/api/scan` (server-side matching).

---

## 1. Current State

### OCR Label Scanning (`scan-button.tsx`)

**Flow:** Tap camera button → native file picker (capture="environment") → photo → POST `/api/scan` with FormData → server OCR → fuzzy match against museum stop titles → return matches with confidence scores.

**Strengths:**
- Auto-select at confidence ≥ 0.8 with ambiguity check (gap ≥ 0.15 from second match).
- Kids mode with playful confirmations.
- Clean error handling with close/retry.

**Weaknesses:**
1. **Discoverability:** The scan button is a 56px circle in a row of controls. No contextual prompt. No tooltip.
2. **Camera UX is native file picker**, not a live viewfinder. Visitor takes a photo blindly — no guidance overlay.
3. **No title-line detection:** The entire label is OCR'd. In crowded labels (wall text, donor plaques), irrelevant text pollutes matching.
4. **No "I'm looking at…" confirmation:** Auto-narration at 0.8 confidence can be wrong (similar titles in the same gallery).
5. **Offline fails silently:** Network error → generic "Failed to process scan" → no next step.
6. **No scan history:** Visitor scans, matches, but accidentally dismisses. Can't re-access the result.

### QR Anchor Scanning (`qr-anchor-scanner.tsx`)

**Flow:** Tap QR button → camera stream → `BarcodeDetector` API scans frames every 200ms → resolve code against museum anchors → update location → show directions to next stop.

**Strengths:**
- Live viewfinder with real-time scanning.
- Location update + spoken directions.
- Clean success/error states.
- Trilingual UI (en/es/he).

**Weaknesses:**
1. **`BarcodeDetector` unavailable on many browsers** (Firefox, older Safari). Fallback is `console.log` + generic error.
2. **No manual code entry.** If camera fails, visitor is stuck.
3. **No cached anchors.** Offline = no QR resolution.
4. **Not integrated into the "I'm lost" flow.** Visitor must know to open QR scanner separately.

---

## 2. Proposed Scan Experience

### 2.1 Design Principles

1. **Audio-first compatible.** Scanning interrupts listening. The guide should acknowledge: "Let me take a look at what you're pointing at."
2. **Confirmation, always.** Never auto-narrate without confirmation, even at high confidence. Museum labels are too similar.
3. **Discoverable but not intrusive.** Prompt scanning at natural moments, not randomly.
4. **Offline-resilient.** If network fails, store the image and match later.
5. **Kid-friendly.** Fun confirmations, large targets, tolerance for shaky photos.

### 2.2 Unified Scan Entry Point

Replace the separate Scan + QR buttons with a single "What am I looking at?" button that handles both modes:

```
Visitor taps "What am I looking at?" (floating action)
      → Camera opens with live viewfinder
      → System detects:
          ├── QR code visible? → Auto-resolve anchor → "You're near Gallery 205"
          └── No QR? → Visitor taps shutter → OCR label scan → match flow
```

**Placement:**
- During audio playback: hidden (don't interrupt).
- After audio stops (guide is "Ready"): fade in at bottom-right as a contextual pill: "See something? Scan it."
- During "Where am I?" flow: prominent, full-width: "Scan a QR code or label to help me find you."

### 2.3 OCR Scan — Improved Flow

```
Step 1: VIEWFINDER
  ┌────────────────────────────────────┐
  │                                    │
  │    ┌──────────────────────┐        │
  │    │    LIVE CAMERA FEED   │        │
  │    │                      │        │
  │    │  ┌──────────────┐    │        │  ← Title-line overlay guide
  │    │  │ Point here at │    │        │     (dashed rectangle)
  │    │  │ the title line│    │        │
  │    │  └──────────────┘    │        │
  │    │                      │        │
  │    └──────────────────────┘        │
  │                                    │
  │         [ 📷 Capture ]             │  ← Large shutter button
  │                                    │
  └────────────────────────────────────┘

Step 2: PROCESSING
  "Let me read that…" (spoken acknowledgment + loading spinner)

Step 3: CONFIRMATION (always, even at high confidence)
  
  HIGH CONFIDENCE (≥ 0.8):
  ┌────────────────────────────────────┐
  │  🎯 Is this it?                    │
  │                                    │
  │  ┌────────────────────────────┐    │
  │  │ "Water Lilies" — Monet     │ ←── │  Large card with title + artist
  │  │ Gallery 205, 2nd Floor     │    │
  │  └────────────────────────────┘    │
  │                                    │
  │  [ ✓ Yes, tell me about it ]       │  ← Primary CTA
  │  [ ✗ No, that's not it    ]        │  ← Secondary
  └────────────────────────────────────┘

  LOW CONFIDENCE (0.5–0.79):
  ┌────────────────────────────────────┐
  │  🤔 I'm not sure. Is it one of    │
  │     these?                         │
  │                                    │
  │  ○ "Water Lilies" — Monet  (72%)  │
  │  ○ "Nymphéas" — Monet      (68%)  │
  │  ○ None of these                   │
  │                                    │
  │  💡 Tip: Try scanning just the     │
  │     title line for a better match. │
  └────────────────────────────────────┘

  NO MATCH (< 0.5):
  ┌────────────────────────────────────┐
  │  🤷 I couldn't identify this.      │
  │                                    │
  │  Try:                              │
  │  • Point at just the big title     │
  │  • Get closer to the label         │
  │  • Type the title manually:        │
  │    ┌────────────────────────┐      │
  │    │ Enter artwork title…   │      │
  │    └────────────────────────┘      │
  └────────────────────────────────────┘

Step 4: NARRATION
  If confirmed → guide speaks about the matched stop.
  If the match is NOT in the current tour: "This isn't on our tour, but I can
  tell you a bit about it." → Generate ad-hoc content (or cached Q&A context).
```

### 2.4 QR Anchor — Improved Flow

```
QR detected in viewfinder → Auto-process (no shutter tap needed)
      → Resolve against museum anchor list
      → Success: "Got it — you're near [location]."
                 Show directions to next tour stop.
                 Option: "Speak directions aloud"
      → Unknown code: "I don't recognize this QR code. It might be
                       the museum's own code, not mine."
      → Offline: Check local cache of anchors.
                 If cached: resolve normally.
                 If not: "I can't check this code without a connection.
                          Enter the number printed below the QR:"
                          [Manual code entry field]
```

### 2.5 Kids Mode Adaptations

| Element | Standard | Kids Mode |
|---------|----------|-----------|
| Scan prompt | "See something? Scan it." | "Want to know about something? Point your camera!" |
| Processing | "Let me read that…" | "Hmm, let me look… 🔍" |
| High-confidence confirm | "Is this it?" | "🎯 I think I found it! Is this the one?" |
| Low-confidence | "I'm not sure." | "🤔 Hmm, tricky! Is it one of these?" |
| No match | "I couldn't identify this." | "🤷 I can't figure this one out! Try getting closer." |
| Not on tour | Ad-hoc narration | "Ooh, bonus discovery! Here's a fun fact about this…" |

---

## 3. Technical Implementation

### 3.1 Camera (Replace file picker with live viewfinder)

```typescript
// Use getUserMedia for live camera feed (same as QR scanner)
const stream = await navigator.mediaDevices.getUserMedia({
  video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }
});
// Show live feed in <video> element
// On "Capture" tap: draw frame to <canvas>, extract blob, send to /api/scan
```

**Fallback chain:**
1. `getUserMedia` → live viewfinder (preferred)
2. `getUserMedia` fails → `<input type="file" capture="environment">` (current)
3. Both fail → manual title entry

### 3.2 OCR Title-Line Detection

**Server-side (`/api/scan`):**

1. Receive image.
2. Run OCR (Tesseract or cloud vision).
3. **NEW:** Extract text regions by position. Prioritize the largest-font text block (usually the title).
4. Fuzzy match the prioritized text against museum stop titles + aliases.
5. If top match is ambiguous, return top 3 matches with confidence.

**Title-line heuristic:**
```python
# Pseudo-code for server-side title extraction
regions = ocr(image)
# Sort by font size (largest first) — title is usually biggest
regions.sort(key=lambda r: r.font_size, reverse=True)
# Take top 1-3 regions as candidate titles
candidates = regions[:3]
# Match each candidate against museum DB
matches = [fuzzy_match(c.text, museum_stops) for c in candidates]
```

### 3.3 Offline Scan Queue

```typescript
// When /api/scan fails due to network:
interface PendingScan {
  id: string;
  imageBlob: Blob;
  museumId: string;
  capturedAt: Date;
  status: "pending" | "resolved";
  matchResult?: ScanMatch;
}

// Store in IndexedDB
// On reconnect: process queued scans automatically
// Notify visitor: "I matched that artwork you scanned earlier — it's [title]."
```

### 3.4 QR Fallback Chain

```typescript
// 1. Try BarcodeDetector API (Chrome, Edge, Safari 15.4+)
if ('BarcodeDetector' in window) {
  const detector = new BarcodeDetector({ formats: ['qr_code'] });
  // ... use detector
}
// 2. Fall back to jsQR library (all browsers)
else {
  const jsQR = await import('jsqr');
  // ... use jsQR on canvas frames
}
// 3. Fall back to manual code entry
else {
  showManualCodeEntry();
}
```

### 3.5 Cached QR Anchors

```typescript
// On tour start, cache all museum anchor codes:
const anchors = await fetch(`/api/museum/${museumId}/anchors`);
offlineCache.put('anchors', anchors);

// On QR scan (offline): resolve from cache
const cached = await offlineCache.get('anchors');
const match = cached.find(a => a.code === scannedCode);
```

---

## 4. Edge Cases

| Edge Case | Handling |
|-----------|----------|
| **Visitor scans a nearby artwork, not current stop** | Match against ALL museum stops, not just tour. If found: "This isn't on our tour, but here's what I know about it." |
| **Visitor scans museum's own QR (not ours)** | QR code doesn't match anchor DB → "This QR code belongs to the museum, not my system. Try looking for gallery numbers instead." |
| **Blurry photo** | OCR returns low confidence → show "Try getting closer" tip before showing matches. |
| **Wrong language on label** | OCR may return French/Dutch text. Matching should normalize diacritics and try cross-language title aliases. |
| **Multiple artworks in frame** | OCR returns multiple title candidates → show all matches, let visitor pick. |
| **Dark gallery / glare** | Camera may produce unusable image → "The photo is too dark. Try turning on your flashlight or getting closer." |
| **Visitor scans while guide is speaking** | Pause audio → acknowledge scan → process → resume or switch to scanned artwork. |
| **Scan result matches a stop already visited** | "We already visited this one! Want to hear about it again?" |
| **Child accidentally triggers camera** | Require a deliberate "Capture" tap (no auto-capture on shake or proximity). Kids mode: even larger capture button. |
| **Privacy: photo of other visitors** | Image is sent to server for OCR only, never stored. Add privacy note on first scan: "I only read the label — I don't store the photo." |

---

## 5. Test Plan

### 5.1 Unit Tests

| Test | Expected |
|------|----------|
| OCR match at 0.85 confidence → single-match confirmation | Confirmation card shown, NOT auto-narrated |
| OCR match at 0.6 confidence → disambiguation | Multiple-choice shown with ≥ 2 options |
| OCR no match → manual entry | Text input field visible |
| QR code in anchor DB → location update | "You are near [location]" shown |
| QR code NOT in DB → unknown code message | "I don't recognize this QR code" shown |
| Network error during scan → offline queue | Scan queued; banner shown |
| `BarcodeDetector` unavailable → jsQR fallback | jsQR loads and scans successfully |
| jsQR unavailable → manual entry | Manual code input field shown |

### 5.2 Integration Tests

| Test | Steps | Expected |
|------|-------|----------|
| Full scan-to-narration | Scan label → confirm match → narration plays | < 8s total from capture to audio start |
| Scan non-tour artwork | Scan artwork not in tour → ad-hoc info | "This isn't on our tour…" + brief info |
| Scan during playback | Scan while guide is speaking | Audio pauses → scan processes → "Want to learn about this instead?" |
| QR + directions | Scan QR → directions shown | Spoken directions match displayed text |
| Offline scan queue | Airplane mode → scan → reconnect | Match notification appears on reconnect |

### 5.3 Museum Field Tests

| Scenario | Test |
|----------|------|
| Dim gallery | Scan 10 labels in < 50 lux lighting. Target: ≥ 7/10 successful matches. |
| Crowded label | Scan labels with 3+ lines of text. Target: title correctly extracted ≥ 8/10. |
| Non-English label | Scan French/Dutch/Hebrew labels. Target: cross-language match ≥ 6/10. |
| Child scanning | Give phone to 7-year-old. Target: successful scan within 2 attempts. |
| Walking + scanning | Scan while walking between stops. Target: no crashes, graceful "hold still" prompt. |
| QR in stairwell | Scan QR with poor lighting + angle. Target: ≥ 8/10 successful scans. |
| 50 scans in one tour | Stress test. Target: no memory leaks, no cache overflow, < 200ms UI jank. |

---

## 6. Success Metrics

| Metric | Target | How |
|--------|--------|-----|
| Scan discovery rate | > 40% of visitors try scan at least once | Track first-scan events / total tours |
| Scan-to-narration time | < 8 seconds | Measure capture → audio start |
| Match accuracy (auto-select) | > 90% correct | Sample confirmed matches; compare to ground truth |
| QR scan success rate | > 95% on supported browsers | Track scan attempts → successes |
| Offline scan recovery | > 80% eventually resolved | Track queued scans → successful matches on reconnect |
| Kids scan completion | > 70% of kids scans result in narration | Track kids-mode scans → confirmed matches |
