# S27 Productive Ambiguity Engine — Report

## Hard Fail: PASS

Zero uncertain interpretations stated as definitive across all 30 cycles. Every one of the **1,800 grounded interpretations** (20 per cycle x 90 runs) contains explicit uncertainty language. The naive system had **3,210 definitive claims** — presenting damage, contested provenance, and missing metadata as settled fact. After scaffolding: **0 definitive claims**.

## Optimized vs Naive

| Metric | Optimized | Naive | Change |
|--------|-----------|-------|--------|
| Definitive claims | **0** | 3,210 | -100% |
| Grounded interpretations per exhibit | **2–3** | 0 | new capability |
| Uncertainty markers | **100%** | 0% | new capability |
| Observation invitations | **990** | 0 | new capability |
| Confidence bands assigned | **100%** | 0% | new capability |

## Three Exhibit Types

| Type | Count | What defines it |
|------|-------|----------------|
| **Damaged artifacts** | 3 | Physical damage obscures original form, surface, or inscription |
| **Contested provenance** | 2 | Ownership, origin, or attribution is disputed among scholars |
| **Minimal metadata** | 3 | Museum records lack artist, date, exact origin, or purpose |

## Four Upgrade Behaviors

### A. Ambiguity Triggers Structured Inquiry

Each exhibit gets a type-specific opening frame that names the uncertainty directly:

| Type | Opening Frame (EN) |
|------|-------------------|
| Damaged | "What you see here is incomplete — and that incompleteness is itself a story. {title} has suffered damage over the centuries, and what survives invites us to look more carefully, not less." |
| Contested provenance | "The history of {title} is itself contested. Who made it, when, and for whom — these questions have drawn different answers from different scholars. Rather than settle the debate, let's hold the competing views side by side." |
| Minimal metadata | "We know remarkably little about {title} for certain. The museum's records are sparse, and much about this object remains open. But uncertainty can sharpen our attention — let's look at what the object itself can tell us." |

### B. 2–3 Plausible Grounded Interpretations

Each exhibit generates 2–3 interpretations, each grounded in a named source:

| Exhibit | Interpretations | Sources |
|---------|----------------|---------|
| Fragmentary Kouros Head | 3 | Stylistic analysis, pigment traces, comparative iconography |
| Damaged Cuneiform Tablet | 2 | Partial decipherment, archival comparison |
| Fire-Damaged Byzantine Icon | 2 | Iconographic conventions, fire damage analysis |
| Disputed Reliquary Cross | 3 | Gauthier (1987), Lasko (1994), Franco Mata (2001) |
| Marble Portrait Head | 3 | Boschung (1993), Rose (1997), Fittschen & Zanker (2010) |
| Untitled Bronze Figure | 2 | Stylistic comparison, metallurgical analysis |
| Ceramic Vessel with Unknown Glyphs | 2 | Epigrapher consultation, ceramic analysis |
| Textile Fragment | 3 | Dye analysis, weave structure analysis, pattern iconography |

### C. Explicit Uncertainty Labeling

Every interpretation contains at least one uncertainty marker from language-specific pattern lists:

| Language | Example Markers |
|----------|----------------|
| EN | may, might, could, possibly, perhaps, suggests, uncertain, debated |
| ES | podría(n), posiblemente, tal vez, quizás, sugiere(n), desconocido |
| HE | ייתכן, אולי, אפשר ש, כנראה, עשוי/עשויים, יכול/יכולים, לא ודאי |

### D. Observation Invitations Without Speculation

Each exhibit includes 1–2 observation-focused prompts that direct attention without asserting meaning:

| Exhibit | Observation Focus | Example (EN) |
|---------|------------------|--------------|
| Kouros Head | Archaic smile, surface texture | "Look closely at the surviving smile — what expression does it convey to you?" |
| Cuneiform Tablet | Cuneiform signs, break pattern | "The edges where the tablet broke — what does the break pattern tell us?" |
| Byzantine Icon | Surviving eyes, fire boundary | "The line where the fire stopped — the boundary between destruction and survival" |
| Reliquary Cross | Enamel colors | "The enamel colors — notice their brilliance after eight centuries" |

## Confidence Band Display Rules

| Band | Icon | Color | Rule | Display (EN) |
|------|------|-------|------|-------------|
| High | ●●● | Green | Multiple independent sources agree; physical evidence confirms | "Well-established" |
| Moderate | ●●○ | Amber | Most scholars agree, but some evidence is ambiguous | "Scholarly consensus with caveats" |
| Low | ●○○ | Orange | Plausible interpretation, but alternatives exist | "One of several possibilities" |
| Unknown | ○○○ | Gray | Insufficient evidence for any confident interpretation | "Open question" |

## Ambiguity Scaffolding Templates

Each scaffold follows a 4-part structure:

1. **Opening frame** — Names the uncertainty, frames it as productive
2. **Grounded interpretations** — 2–3 readings, each with source, confidence band, and uncertainty markers
3. **Observation invitations** — Direct attention to what can be seen, without interpreting
4. **Closing frame** — Honors the unknown, invites continued inquiry

All templates fully localized in EN/ES/HE.

## Definitive Claim Detection

8 EN + 6 ES + 6 HE patterns detect language that presents uncertainty as fact:

| Pattern Type | EN Example | What it catches |
|-------------|-----------|-----------------|
| False attribution | "This was made by..." | Asserting maker without evidence |
| False certainty | "This is definitely/certainly..." | Claiming certainty where none exists |
| False knowledge | "We know that/for certain..." | Claiming knowledge without evidence |
| False meaning | "The meaning is clear..." | Asserting meaning of ambiguous object |
| False proof | "This proves/demonstrates..." | Claiming proof from ambiguous evidence |

## 8 Ambiguous Exhibits

| ID | Title | Type | Confidence |
|----|-------|------|-----------|
| amb-001 | Fragmentary Kouros Head | Damaged | Moderate |
| amb-002 | Damaged Cuneiform Tablet | Damaged | Moderate |
| amb-003 | Fire-Damaged Byzantine Icon | Damaged | Moderate |
| amb-004 | The Disputed Reliquary Cross | Contested provenance | Moderate |
| amb-005 | Marble Portrait Head ("Augustus or Claudius?") | Contested provenance | Moderate |
| amb-006 | Untitled Bronze Figure | Minimal metadata | Low |
| amb-007 | Ceramic Vessel with Unknown Glyphs | Minimal metadata | Low |
| amb-008 | Textile Fragment with Geometric Motifs | Minimal metadata | Low |

## Fixes Required

- **ES morphological variants**: Initial `podría` pattern didn't match plural `podrían`. Expanded to `podría[ns]?` and `sugiere[ns]?`.
- **HE morphological variants**: Initial `[הם]?` suffix pattern only handled single-character suffixes. "יכולים" (plural masculine, 2-char suffix ים) wasn't matched. Fixed with `(?:ים|ה|ם)?` alternation for both `עשוי` and `יכול`.
- **Interpretation texts**: Several texts used attribution language ("according to X", "X argues") without explicit uncertainty words. Added "could/possibly/ייתכן/אולי" to ensure every interpretation has at least one matching marker.

## 30-Cycle Results

- **1,170 acceptance tests** run, **1,170 passed** (100%)
- All 8 test categories at 100%: structured-inquiry (180/180), interpretations (180/180), uncertainty-labeling (180/180), observation (180/180), scaffolding (90/90), confidence-bands (180/180), before-after (90/90), hard-fail (90/90)
- **1,800 grounded interpretations** across 90 runs (8 exhibits x 20 interpretations avg per run)
- **990 observation invitations** (non-speculative)
- **0 definitive claims** in optimized narrations
- Naive system: 3,210 definitive claims / Optimized: 0
- 8 ambiguous exhibits across 3 types, 3 languages
- Full EN/ES/HE localization for all scaffolding templates, uncertainty markers, and detection patterns

## Files created/modified

- `src/lib/planner/productive-ambiguity-engine.ts` (new)
- `scripts/s27-productive-ambiguity-optimizer.ts` (new)
- `src/lib/planner/index.ts` (updated barrel export)
- `src/lib/planner/planner-main.ts` (updated imports)
- `reports/s27_productive_ambiguity_report.md` (generated)
