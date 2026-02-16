# ADR-006: OCR-Only Artifact Scanning — No Computer Vision

**Status:** Accepted  
**Date:** 2026-02-09  
**Deciders:** Engineering team  
**Source reports:** `ARTIFACT_SCANNING_QA_REPORT.md`, `ARTIFACT_SCAN_EXPANSION_REPORT.md`

## Context

Visitors want to scan artworks with their phone camera to get instant information. The ideal solution would use computer vision (GPT-4V, Google Lens) to identify artworks visually. However, vision APIs are expensive per-call, slow (2–5 seconds), and can hallucinate identifications with false confidence.

## Decision

**The scan feature uses OCR (Tesseract.js, client-side) to read museum label text, then matches the extracted text against the museum database using Jaccard word-overlap similarity.** No AI vision model is used.

Pipeline: Photo → Tesseract.js OCR → extracted text → Jaccard similarity match → top 3 results.
- `SCAN_MATCH_MIN_CONFIDENCE: 0.5` (Jaccard similarity threshold).
- `SCAN_AUTO_NARRATE_CONFIDENCE: 0.8` (auto-identify with ambiguity check).
- When OCR returns no matches, the system provides observational guidance rather than claiming to identify the artwork.

The system explicitly never implies it "recognizes" artworks visually.

## Consequences

**Positive:**
- Zero cost per scan (client-side Tesseract.js).
- No hallucinated identifications — either the label text matches a known artwork, or the system says "I couldn't read that label."
- Works offline once the database is cached.
- Privacy: no images are sent to external APIs.

**Negative:**
- Cannot identify artworks without visible labels (unlabeled sculptures, damaged plaques).
- OCR quality depends on photo quality, lighting, and label font.
- Cannot scan 3D objects or interpret visual content.
- Significantly less capable than a vision-AI-powered scanner.
