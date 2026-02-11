# Heuristic Evaluation — Mobile, In-Museum Constraints

**Context:** MuseumGuide, audio-first PWA. Evaluated under real constraints: noise, poor connectivity, attention fragmentation, one-handed use, screen glare, ambient crowd.

---

## Top 25 Issues (Severity × Impact)

### Critical (P0) — Tour breaks or visitor loses trust

| # | Issue | Where | Fix | Success Metric |
|---|-------|-------|-----|----------------|
| 1 | **TTS failure leaves visitor in silence** — No fallback when ElevenLabs/Hugging Face is unreachable. `use-tour.ts:295` throws; visitor sees nothing. | `/visit` + `use-tour.ts` | On TTS failure: (a) auto-show transcript panel, (b) display a calm banner "Audio unavailable — reading mode active", (c) queue retry in background. Never leave the visitor in silence. | 0% silent failures — every TTS error results in visible text within 500ms. |
| 2 | **Tour generation fails with opaque error** — `/api/tour/generate` returns 500; `start/page.tsx` shows `FriendlyError` but no actionable next step for "no museum data found". | `/start` | Add three clear CTAs on failure: "Try a different museum", "Retry", "Start a basic highlights tour (offline-safe)". Show which step failed (syncing/generating). | Error screen always has ≥2 actionable CTAs; bounce rate on error < 20%. |
| 3 | **No offline tour continuation** — `OfflineCache` + `PrefetchService` exist in code but aren't wired into the tour playback. If connection drops mid-tour, next stop fails. | `use-tour.ts` + `offline/` | Wire `PrefetchService.prefetchUpcoming()` on every `nextStop()`. On network loss, serve cached audio/text. Show "Offline — using cached content" banner. | Visitor can play ≥ 3 stops ahead after network loss. |
| 4 | **No "repeat directions" affordance** — Walking transitions speak once; in noisy galleries, visitors miss them. `vl.repeatThat` exists but only repeats stop narration, not walking directions. | `/visit` walking transition | Add a "Repeat directions" button during walking transitions. Store `lastWalkingInstruction` in state; on tap, re-speak via `speakText()`. | Button visible during 100% of walking transitions; tap rate > 8%. |
| 5 | **Rate limit hit silently** — `rateLimitInfo` is tracked but never shown to the visitor. When Q&A or TTS rate limit triggers, the visitor gets no response. | `/visit` Q&A + TTS | When rate-limited: show a calm "Give me a moment — lots of questions today" message with countdown. Never show a blank/frozen UI. | 100% of rate limit events produce a visible user message. |

### High (P1) — Significant friction or confusion

| # | Issue | Where | Fix | Success Metric |
|---|-------|-------|-----|----------------|
| 6 | **Scan button is too subtle** — `ScanButton` renders as a 56px outline circle at the bottom of a busy control bar. First-time users don't find it. | `/visit` controls | Move Scan to a contextual floating action after the guide says "take a look" or when audio stops. Add pulse animation on first appearance per session. | Scan discovery rate > 40% (tracked via first-tap latency). |
| 7 | **Walking transition → "I'm there" is confusing** — Visitors don't know what triggers the transition end. The button says "I've arrived" but appears during narration, before walking. | `/visit` | Only show "I've arrived" button AFTER the walking instructions finish speaking. Add a subtitle: "Tap when you see [next stop title]". | Post-transition confusion reports < 5% in feedback. |
| 8 | **Pocket mode not discoverable** — `usePocketMode` works (Wake Lock) but the toggle is a tiny icon. Visitors don't know audio continues with screen off. | `/visit` header | On first tour, show a one-time tooltip: "Put your phone away — I'll keep talking." Add a prominent "Pocket mode" pill during playback. | Pocket mode activation > 15% of tours. |
| 9 | **Transcript auto-hide is jarring** — When audio starts, transcript fades out (`showNarrationText` → false). In noisy environments, visitors want BOTH. | `/visit` | Default: show transcript in noisy/slow-connection environments (detect via microphone amplitude or connectivity quality). Let manual toggle stick. | Transcript visible during > 60% of stops in "poor" connectivity. |
| 10 | **No haptic/visual feedback on tap** — `haptic()` helper exists but is called in < 30% of interactive elements. Buttons feel dead. | All buttons | Add `haptic(15)` to every primary action button. Add `:active` scale transform (0.97) for visual confirmation. | 100% of primary buttons have haptic + visual feedback. |

### Medium (P2) — Noticeable quality gap

| # | Issue | Where | Fix | Success Metric |
|---|-------|-------|-----|----------------|
| 11 | **Museum etiquette coaching is too frequent for non-kids** — Every 4th stop shows "Inside voices!" — annoying for adults in scholarly mode. | `/visit` etiquette block | Only show etiquette hints when `isKidsMode === true`. Remove for all other social modes. | 0 etiquette hints shown in solo/scholarly/date/friends modes. |
| 12 | **Q&A voice input misses short questions** — `endsWith('?')` heuristic in `QAButton` fails for "Artist?" or single-word queries. | `qa-button.tsx` | Treat any voice input < 4 words as a complete question after 2 seconds of silence. Add "Submit" button alongside auto-submit. | Short questions (< 4 words) accepted without re-prompt > 90%. |
| 13 | **Share card doesn't respect sacred spaces** — `ShareableCard` prompts at tour end regardless of the last stop's section. A memorial hall share prompt is inappropriate. | `visit/page.tsx` + `sharing/types.ts` | Use `shouldSuppressSharing()` from `ShareEthicsPolicy` before showing share prompts. Check the last stop's `sectionHint` against `suppressedZones`. | 0 share prompts in configured no-share zones. |
| 14 | **No loading state during stop transitions** — Between stopping audio and starting the next stop, there's a 1-3s gap with no visual activity. Feels broken. | `/visit` | Show a subtle breathing/loading animation during the gap between stops. Display "Preparing next stop…" text. | Perceived gap time < 1s (animation fills the gap). |
| 15 | **Language switch mid-tour is impossible** — Language is set at `/start` and stored in context. No way to change it during the tour. | `/visit` settings | Add language selector to `MidTourSettingsPanel`. On change, regenerate scripts for remaining stops in background. | Language change available mid-tour; switch time < 5s. |

### Low-Medium (P2-P3) — Polish and edge cases

| # | Issue | Where | Fix | Success Metric |
|---|-------|-------|-----|----------------|
| 16 | **Text contrast fails in bright sunlight** — `text-muted-foreground` on `bg-muted/30` is ~3:1 contrast ratio. Unreadable outdoors/near windows. | Global CSS | Increase minimum contrast to 4.5:1 for all text. Add a "high contrast" toggle in accessibility panel (already built). | WCAG AA compliance on all text elements. |
| 17 | **"Where am I?" sheet doesn't work without section data** — If `sectionHint` is null, the reorientation sheet shows "You should be near The current gallery" — useless. | ReorientationSheet | When no section data: say "I'm not sure exactly where you are. Look for gallery numbers above doorways, then tell me the number." Add a manual gallery-number input. | Reorientation sheet always has an actionable instruction. |
| 18 | **QR scanner fallback is console.log** — `qr-anchor-scanner.tsx` logs errors but shows nothing useful when `BarcodeDetector` is missing. | `qr-anchor-scanner.tsx` | Integrate `jsQR` as fallback. If both fail, show manual code entry UI: "Enter the code printed below the QR." | QR scanning works on ≥ 95% of modern mobile browsers. |
| 19 | **Audio mode (speaker/headphones) defaults to headphones** — Families often share one phone speaker. The default should adapt to social mode. | `/visit` audio mode | Default to "speaker" when `socialMode === "kids"` or `"friends"`. Show gallery etiquette reminder on speaker switch. | Default matches social mode expectation; etiquette shown 100% of speaker activations. |
| 20 | **Post-tour feedback only has micro-ratings** — "Loved/Okay/Move on" per stop + category tags. No way to report what delighted or what broke. | Post-tour flow | Add a "What made this special?" open-ended voice input (20s max) after the celebration. Optional, skippable, audio-first. | > 10% of completed tours include open feedback. |
| 21 | **Session export button is invisible to regular visitors** — `SessionExportButton` requires scholarly mode awareness. Researchers won't know it exists. | `/visit` post-tour | Show "Export session data" link in the post-tour summary for ALL modes (not just scholarly). Scholarly mode auto-expands it. | Export used by > 2% of scholarly-mode tours. |
| 22 | **Preflight check blocks on slow connections** — `/api/tour/preflight` is called on museum selection; on 3G, it takes 4+ seconds with no feedback. | `/start` preflight | Show a skeleton "Checking museum data…" card immediately. Add a 5s timeout → "Data check is taking longer than usual. You can still start." | Preflight always shows progress within 200ms. |
| 23 | **One-handed use is difficult** — Primary controls (Next Stop, Pause) are centered; "I'm lost" is at the bottom. Hard to reach on large phones. | `/visit` layout | Move primary controls to bottom-right (right thumb zone). Use edge-swipe gestures: swipe right = next stop, swipe left = previous, long-press = pause. | All primary actions reachable within 60px of bottom-right corner. |
| 24 | **No screen reader announcements on state changes** — When the guide starts speaking or transitions, there are no `aria-live` regions. | `/visit` | Add `aria-live="polite"` region for guide state changes. Announce: "Guide is speaking", "Walking to next stop", "Stop complete". | VoiceOver/TalkBack announces every state change. |
| 25 | **"Snack break" menu has fake data** — The "Nearby café/restrooms" buttons don't query real data. They suggest amenities that may not exist. | `/visit` break menu | When no grounded amenity data: show "Ask a staff member about the nearest café" instead of listing options. Use `AVAILABILITY_COPY.checkWithStaff` pattern. | 0 fabricated amenity suggestions. |

---

## Evaluation Method
- **Heuristics:** Nielsen's 10 + audio-first museum-specific constraints (noise, glare, one-handed, child interruptions, connectivity, institutional dignity).
- **Severity:** P0 = tour-breaking; P1 = significant friction; P2 = noticeable gap; P3 = polish.
- **Impact:** Based on frequency × user segments affected × recovery difficulty.
