# MuseStream: contributor and agent guide

This file is for anyone changing this repository, human or coding agent. It
lists the product rules the code is built around and the checks a change has
to pass. Source comments that say "AGENTS.md rule #N" refer to the numbered
rules below.

## Before you push

```bash
npm ci --legacy-peer-deps
npx prisma generate
npx tsc --noEmit           # 0 errors, strict mode
npm run lint               # 0 errors
npm run test:ci:coverage   # all tests pass, coverage floors hold
npm run build:skip-gate    # needs DATABASE_URL, AUTH_SECRET, NEXTAUTH_URL (placeholders are fine)
```

CI (`.github/workflows/ci.yml`) runs the same four checks. Coverage floors in
`vitest.config.ts` and the workflow are a ratchet: raise them, never lower them.

## Hard constraints

- **No language model at runtime** ([ADR-001](docs/adr/001-no-llm-at-runtime.md)).
  Narration and Q&A are assembled from templates and museum records.
  `tests/invariants.test.ts` fails if `src/` imports an LLM SDK or calls an
  LLM API.
- **Neural TTS only** ([ADR-002](docs/adr/002-neural-tts-only.md)). No
  `window.speechSynthesis`, `SpeechSynthesisUtterance` or OS voices, and no
  silent fallback to them. If every provider fails, show the text.
- **Refuse rather than guess** ([ADR-004](docs/adr/004-refusal-first-philosophy.md)).
  Generation stops below the data threshold (`src/lib/invariants.ts`); Q&A
  says when the data does not cover a question.
- **Provenance on every stop.** Each stop carries its sources, a provenance
  label and a confidence value (`src/lib/provenance/`). Labels are not blended,
  and anything tagged `ai_inference` is capped at reliability 25. A tour
  without provenance is blocked (`MISSING_PROVENANCE`).
- **Scanning is OCR only** ([ADR-006](docs/adr/006-ocr-only-scanning.md)).
- **Validate input** on API routes (Zod), keep the scraper's SSRF checks, keep
  rate limits on, keep secrets in environment variables.

The ten behavioural invariants and their tests are described in
[ADR-009](docs/adr/009-invariant-enforced-build-gates.md).

## Narration rules

These are what the scriptwriter (`src/lib/scriptwriter/`), the planner
(`src/lib/planner/`) and the quality gate (`src/lib/tour-quality-gate.ts`) are
written to. The numbering is historical and has two rules under 8 and two under
9; it is kept because the source refers to it.

- **6. Gallery numbers are for navigation only.** "We're heading to Gallery 3"
  is fine. A stop titled "Gallery 5", or narration whose subject is the
  gallery, is not. Narration starts from the object or the story.
- **7. First-person guide voice.** The guide is walking with the visitor:
  "Stand with me here", "Notice this detail". Not encyclopedic ("This painting
  was created in 1889 and depicts"), not label copy ("Oil on canvas, 73.7 by
  92.1 cm"), not third person ("Visitors often notice"), not passive.
- **8. Pacing.** Early stops (first quarter) are short and inviting. Middle
  stops go deeper. Late stops (last quarter) are reflective and refer back to
  earlier ones. Flat pacing or an information dump at the start fails the gate.
- **8. Conflict.** Every tour includes at least one real tension (cultural,
  moral, technological, or a historical disagreement), and the guide
  acknowledges it: "Scholars still disagree about". A tour with none fails
  (`NO_CONFLICTS`).
- **9. Closing.** A tour ends with three parts in order: a reflection on what
  was seen, a connection to the present day, and a human thank-you. It does not
  end on logistics, a stray fact or "Thank you for visiting"
  (`MISSING_ENDING`, `CLOSING_FORBIDDEN_PATTERN`).
- **9. Silence.** At least one stop has an intentional silence of 5 to 10
  seconds, introduced in words: "Let's stop talking for a moment and just
  look." (`NO_SILENCE_MOMENT`)
- **10. Live Q&A.** A question pauses the tour. The answer acknowledges the
  question, ties back to the object at the current stop, and bridges back to
  the narration. No chatbot phrasing.
- **Meaning before facts.** Say why the object matters first; add a date, a
  name or a dimension only if it earns its place.
- **Humanity check.** Before synthesis, `src/lib/tts/humanity-check.ts` rejects
  scripts with uniform sentence length or no pauses.

## Product behaviour

- Voice first: the guide speaks by default and text is support.
- A generated tour is a real `VisitPlan`: ordered stops, time estimates,
  walking directions and a script per stop.
- Audio starts on its own once generation finishes.

## Repository conventions

- The web app is `src/`, `prisma/`, `tests/` and `scripts/`. Everything under
  `experiments/` is outside the type check, lint, tests and build.
- Keep README claims measurable. `tests/invariants.test.ts` lints this file,
  the README and public copy for prohibited claims.
- Small, themed commits. Do not commit `.env*` files or database files.
