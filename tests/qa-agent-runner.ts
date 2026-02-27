#!/usr/bin/env npx tsx
/**
 * MuseStream QA Agent Runner — 30-Cycle Bug Crusher
 * 
 * Simulates 30 distinct user journeys through the app by calling
 * real API routes via HTTP against the running dev server.
 * 
 * Usage:
 *   npx tsx tests/qa-agent-runner.ts
 *   npx tsx tests/qa-agent-runner.ts --cycle 5       # Run only cycle 5
 *   npx tsx tests/qa-agent-runner.ts --from 10 --to 15  # Run cycles 10-15
 */

const BASE_URL = process.env.QA_BASE_URL || "http://localhost:3000";
const TIMEOUT_MS = 120_000; // 2 minutes per API call (tour gen can be slow)

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface CycleConfig {
  cycle: number;
  museum: string;
  audience: string;
  social: string;
  duration: number;
  vibe: string;
  language: string;
  guide: string;
  /** If set, this cycle is expected to fail gracefully at this step (no static data, etc.) */
  expectGracefulFailAt?: string;
  /** Description of what this cycle stress-tests */
  stressTest?: string;
}

interface StepResult {
  step: string;
  passed: boolean;
  statusCode?: number;
  error?: string;
  details?: string;
  responseBody?: unknown;
  durationMs: number;
}

interface CycleResult {
  cycle: number;
  config: CycleConfig;
  steps: StepResult[];
  passed: boolean;
  firstFailure?: { step: string; error: string };
}

interface Fix {
  cycle: number;
  step: string;
  file: string;
  problem: string;
  fix: string;
  verified: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════
// 30 CYCLE DEFINITIONS
// ═══════════════════════════════════════════════════════════════════════════

const CYCLES: CycleConfig[] = [
  { cycle: 1,  museum: "met",     audience: "casual",      social: "solo",       duration: 60,  vibe: "highlights",    language: "en", guide: "warm" },
  { cycle: 2,  museum: "aic",     audience: "enthusiast",  social: "couple",     duration: 90,  vibe: "deep",          language: "en", guide: "scholarly" },
  { cycle: 3,  museum: "rijks",   audience: "family",      social: "family",     duration: 60,  vibe: "highlights",    language: "en", guide: "playful" },
  { cycle: 4,  museum: "met",     audience: "expert",      social: "solo",       duration: 120, vibe: "deep",          language: "en", guide: "scholarly" },
  { cycle: 5,  museum: "louvre",  audience: "casual",      social: "friends",    duration: 60,  vibe: "highlights",    language: "es", guide: "warm" },
  { cycle: 6,  museum: "prado",   audience: "enthusiast",  social: "solo",       duration: 90,  vibe: "deep",          language: "es", guide: "dramatic" },
  { cycle: 7,  museum: "aic",     audience: "kids",        social: "family",     duration: 45,  vibe: "highlights",    language: "en", guide: "playful" },
  { cycle: 8,  museum: "british", audience: "scholar",     social: "solo",       duration: 120, vibe: "deep",          language: "en", guide: "scholarly" },
  { cycle: 9,  museum: "met",     audience: "casual",      social: "solo",       duration: 30,  vibe: "chill",         language: "en", guide: "warm" },
  { cycle: 10, museum: "rijks",   audience: "casual",      social: "couple",     duration: 60,  vibe: "highlights",    language: "en", guide: "warm" },
  { cycle: 11, museum: "uffizi",  audience: "enthusiast",  social: "friends",    duration: 90,  vibe: "highlights",    language: "en", guide: "dramatic" },
  { cycle: 12, museum: "met",     audience: "family",      social: "family",     duration: 60,  vibe: "highlights",    language: "he", guide: "warm" },
  { cycle: 13, museum: "aic",     audience: "casual",      social: "solo",       duration: 60,  vibe: "chill",         language: "en", guide: "warm" },
  { cycle: 14, museum: "louvre",  audience: "expert",      social: "solo",       duration: 120, vibe: "highlights",    language: "en", guide: "scholarly" },
  { cycle: 15, museum: "moma",    audience: "casual",      social: "couple",     duration: 60,  vibe: "highlights",    language: "en", guide: "warm" },
  { cycle: 16, museum: "british", audience: "student",     social: "group",      duration: 90,  vibe: "deep",          language: "en", guide: "playful" },
  { cycle: 17, museum: "prado",   audience: "casual",      social: "solo",       duration: 30,  vibe: "highlights",    language: "es", guide: "warm" },
  { cycle: 18, museum: "met",     audience: "enthusiast",  social: "friends",    duration: 90,  vibe: "highlights",    language: "en", guide: "dramatic" },
  { cycle: 19, museum: "rijks",   audience: "scholar",     social: "solo",       duration: 120, vibe: "deep",          language: "en", guide: "scholarly" },
  { cycle: 20, museum: "aic",     audience: "family",      social: "family",     duration: 60,  vibe: "highlights",    language: "en", guide: "playful" },
  { cycle: 21, museum: "uffizi",  audience: "casual",      social: "couple",     duration: 60,  vibe: "highlights",    language: "en", guide: "warm" },
  { cycle: 22, museum: "met",     audience: "casual",      social: "solo",       duration: 45,  vibe: "chill",         language: "en", guide: "playful" },
  { cycle: 23, museum: "louvre",  audience: "casual",      social: "solo",       duration: 60,  vibe: "highlights",    language: "es", guide: "warm" },
  { cycle: 24, museum: "british", audience: "enthusiast",  social: "friends",    duration: 90,  vibe: "deep",          language: "en", guide: "scholarly" },
  { cycle: 25, museum: "prado",   audience: "expert",      social: "solo",       duration: 120, vibe: "highlights",    language: "es", guide: "dramatic" },
  { cycle: 26, museum: "rijks",   audience: "casual",      social: "solo",       duration: 30,  vibe: "chill",         language: "en", guide: "warm" },
  { cycle: 27, museum: "aic",     audience: "scholar",     social: "solo",       duration: 120, vibe: "deep",          language: "en", guide: "scholarly" },
  { cycle: 28, museum: "met",     audience: "casual",      social: "group",      duration: 60,  vibe: "highlights",    language: "he", guide: "warm" },
  { cycle: 29, museum: "moma",    audience: "enthusiast",  social: "solo",       duration: 90,  vibe: "highlights",    language: "en", guide: "dramatic" },
  { cycle: 30, museum: "uffizi",  audience: "family",      social: "family",     duration: 60,  vibe: "highlights",    language: "en", guide: "playful" },
  // ── Cycles 31-60: deeper coverage with new combos, edge cases, and smithsonian ──
  { cycle: 31, museum: "smithsonian", audience: "casual",    social: "solo",       duration: 60,  vibe: "highlights",    language: "en", guide: "warm" },
  { cycle: 32, museum: "met",         audience: "student",   social: "group",      duration: 90,  vibe: "deep",          language: "en", guide: "scholarly" },
  { cycle: 33, museum: "louvre",      audience: "family",    social: "family",     duration: 45,  vibe: "highlights",    language: "en", guide: "playful" },
  { cycle: 34, museum: "prado",       audience: "scholar",   social: "solo",       duration: 120, vibe: "deep",          language: "es", guide: "scholarly" },
  { cycle: 35, museum: "british",     audience: "casual",    social: "couple",     duration: 60,  vibe: "chill",         language: "en", guide: "warm" },
  { cycle: 36, museum: "rijks",       audience: "expert",    social: "solo",       duration: 120, vibe: "deep",          language: "en", guide: "dramatic" },
  { cycle: 37, museum: "uffizi",      audience: "student",   social: "group",      duration: 90,  vibe: "highlights",    language: "en", guide: "scholarly" },
  { cycle: 38, museum: "moma",        audience: "kids",      social: "family",     duration: 45,  vibe: "chill",         language: "en", guide: "playful" },
  { cycle: 39, museum: "aic",         audience: "casual",    social: "friends",    duration: 60,  vibe: "highlights",    language: "en", guide: "dramatic" },
  { cycle: 40, museum: "met",         audience: "casual",    social: "couple",     duration: 30,  vibe: "chill",         language: "he", guide: "concise" },
  { cycle: 41, museum: "louvre",      audience: "enthusiast", social: "solo",      duration: 90,  vibe: "deep",          language: "en", guide: "dramatic" },
  { cycle: 42, museum: "smithsonian", audience: "family",    social: "family",     duration: 60,  vibe: "highlights",    language: "en", guide: "playful" },
  { cycle: 43, museum: "prado",       audience: "kids",      social: "family",     duration: 45,  vibe: "highlights",    language: "es", guide: "playful" },
  { cycle: 44, museum: "british",     audience: "expert",    social: "solo",       duration: 120, vibe: "deep",          language: "en", guide: "dramatic" },
  { cycle: 45, museum: "rijks",       audience: "student",   social: "group",      duration: 90,  vibe: "highlights",    language: "en", guide: "warm" },
  { cycle: 46, museum: "uffizi",      audience: "scholar",   social: "solo",       duration: 120, vibe: "deep",          language: "en", guide: "scholarly" },
  { cycle: 47, museum: "met",         audience: "kids",      social: "family",     duration: 45,  vibe: "highlights",    language: "en", guide: "playful" },
  { cycle: 48, museum: "moma",        audience: "family",    social: "family",     duration: 60,  vibe: "chill",         language: "en", guide: "warm" },
  { cycle: 49, museum: "aic",         audience: "expert",    social: "solo",       duration: 120, vibe: "deep",          language: "en", guide: "dramatic" },
  { cycle: 50, museum: "louvre",      audience: "student",   social: "group",      duration: 90,  vibe: "highlights",    language: "es", guide: "playful" },
  { cycle: 51, museum: "smithsonian", audience: "enthusiast", social: "couple",    duration: 90,  vibe: "deep",          language: "en", guide: "scholarly" },
  { cycle: 52, museum: "prado",       audience: "casual",    social: "friends",    duration: 60,  vibe: "highlights",    language: "en", guide: "warm" },
  { cycle: 53, museum: "british",     audience: "family",    social: "family",     duration: 60,  vibe: "highlights",    language: "en", guide: "playful" },
  { cycle: 54, museum: "rijks",       audience: "kids",      social: "family",     duration: 45,  vibe: "chill",         language: "en", guide: "playful" },
  { cycle: 55, museum: "met",         audience: "scholar",   social: "solo",       duration: 120, vibe: "deep",          language: "he", guide: "scholarly" },
  { cycle: 56, museum: "uffizi",      audience: "casual",    social: "solo",       duration: 30,  vibe: "chill",         language: "en", guide: "concise" },
  { cycle: 57, museum: "moma",        audience: "scholar",   social: "solo",       duration: 120, vibe: "deep",          language: "en", guide: "scholarly" },
  { cycle: 58, museum: "aic",         audience: "student",   social: "group",      duration: 90,  vibe: "highlights",    language: "en", guide: "warm" },
  { cycle: 59, museum: "louvre",      audience: "kids",      social: "family",     duration: 45,  vibe: "highlights",    language: "en", guide: "playful" },
  { cycle: 60, museum: "smithsonian", audience: "expert",    social: "solo",       duration: 120, vibe: "deep",          language: "en", guide: "dramatic" },
  // ── Cycles 61-90: STRESS TESTS — adversarial edge cases for production readiness ──
  // Untested languages
  { cycle: 61, museum: "met",         audience: "casual",      social: "solo",       duration: 60,  vibe: "highlights",    language: "fr", guide: "warm",      stressTest: "French language tour" },
  { cycle: 62, museum: "louvre",      audience: "enthusiast",  social: "couple",     duration: 90,  vibe: "deep",          language: "fr", guide: "dramatic",  stressTest: "Louvre in native French" },
  { cycle: 63, museum: "rijks",       audience: "casual",      social: "solo",       duration: 60,  vibe: "highlights",    language: "de", guide: "warm",      stressTest: "German language tour" },
  { cycle: 64, museum: "met",         audience: "enthusiast",  social: "solo",       duration: 90,  vibe: "deep",          language: "ja", guide: "scholarly",  stressTest: "Japanese language tour" },
  { cycle: 65, museum: "british",     audience: "casual",      social: "solo",       duration: 60,  vibe: "highlights",    language: "zh", guide: "warm",      stressTest: "Chinese language tour" },
  { cycle: 66, museum: "prado",       audience: "casual",      social: "solo",       duration: 60,  vibe: "highlights",    language: "ar", guide: "warm",      stressTest: "Arabic language tour" },
  // Extreme durations
  { cycle: 67, museum: "met",         audience: "casual",      social: "solo",       duration: 15,  vibe: "chill",         language: "en", guide: "concise",   stressTest: "Minimum 15-minute tour" },
  { cycle: 68, museum: "aic",         audience: "expert",      social: "solo",       duration: 240, vibe: "deep",          language: "en", guide: "scholarly",  stressTest: "Maximum 4-hour tour" },
  // Untested social modes
  { cycle: 69, museum: "met",         audience: "kids",        social: "field-trip",  duration: 45,  vibe: "highlights",    language: "en", guide: "playful",   stressTest: "field-trip social mode (hyphenated)" },
  { cycle: 70, museum: "aic",         audience: "student",     social: "scholarly",   duration: 120, vibe: "deep",          language: "en", guide: "scholarly",  stressTest: "scholarly social mode" },
  // Museums without static data — should fail gracefully at MUSEUM_SYNC or TOUR_GENERATION
  { cycle: 71, museum: "guggenheim-nyc", audience: "casual",   social: "solo",       duration: 60,  vibe: "highlights",    language: "en", guide: "warm",      stressTest: "Museum without static data (Guggenheim)", expectGracefulFailAt: "MUSEUM_SYNC" },
  { cycle: 72, museum: "getty",        audience: "enthusiast",  social: "couple",     duration: 90,  vibe: "deep",          language: "en", guide: "scholarly",  stressTest: "Museum without static data (Getty)", expectGracefulFailAt: "MUSEUM_SYNC" },
  { cycle: 73, museum: "vatican-museums", audience: "casual",   social: "solo",       duration: 60,  vibe: "highlights",    language: "en", guide: "dramatic",  stressTest: "Museum without static data (Vatican)", expectGracefulFailAt: "MUSEUM_SYNC" },
  { cycle: 74, museum: "hermitage",    audience: "scholar",     social: "solo",       duration: 120, vibe: "deep",          language: "en", guide: "scholarly",  stressTest: "Museum without static data (Hermitage)", expectGracefulFailAt: "MUSEUM_SYNC" },
  // Invalid/garbage inputs — should default gracefully, NOT crash
  { cycle: 75, museum: "met",         audience: "casual",      social: "solo",       duration: 60,  vibe: "nonexistent-vibe", language: "en", guide: "warm",   stressTest: "Invalid vibe → should default to highlights" },
  { cycle: 76, museum: "met",         audience: "invalid-type", social: "solo",      duration: 60,  vibe: "highlights",    language: "en", guide: "warm",      stressTest: "Invalid audience type → should default" },
  { cycle: 77, museum: "aic",         audience: "casual",      social: "invalid-mode", duration: 60, vibe: "highlights",   language: "en", guide: "warm",      stressTest: "Invalid social mode → should default to solo" },
  { cycle: 78, museum: "rijks",       audience: "casual",      social: "solo",       duration: 60,  vibe: "highlights",    language: "xx", guide: "warm",      stressTest: "Invalid language code → should default to en" },
  // Unusual but valid combos — edge-case personality conflicts
  { cycle: 79, museum: "met",         audience: "expert",      social: "kids",       duration: 120, vibe: "deep",          language: "en", guide: "playful",   stressTest: "Expert audience + kids social + playful guide" },
  { cycle: 80, museum: "louvre",      audience: "kids",        social: "solo",       duration: 30,  vibe: "chill",         language: "es", guide: "scholarly",  stressTest: "Kids + solo + scholarly guide" },
  // Rapid successive same-museum requests (cache stress)
  { cycle: 81, museum: "met",         audience: "casual",      social: "solo",       duration: 60,  vibe: "highlights",    language: "en", guide: "warm",      stressTest: "Rapid re-request #1 (met)" },
  { cycle: 82, museum: "met",         audience: "enthusiast",  social: "couple",     duration: 90,  vibe: "deep",          language: "en", guide: "dramatic",  stressTest: "Rapid re-request #2 (met, different params)" },
  { cycle: 83, museum: "met",         audience: "family",      social: "family",     duration: 45,  vibe: "chill",         language: "he", guide: "playful",   stressTest: "Rapid re-request #3 (met, Hebrew + family)" },
  // Museums with hyphens in IDs
  { cycle: 84, museum: "british-museum", audience: "casual",   social: "solo",       duration: 60,  vibe: "highlights",    language: "en", guide: "warm",      stressTest: "Full hyphenated ID (british-museum)" },
  // More language + museum combos
  { cycle: 85, museum: "uffizi",      audience: "casual",      social: "couple",     duration: 60,  vibe: "highlights",    language: "fr", guide: "warm",      stressTest: "Uffizi in French" },
  { cycle: 86, museum: "moma",        audience: "casual",      social: "solo",       duration: 60,  vibe: "chill",         language: "de", guide: "concise",   stressTest: "MoMA in German" },
  { cycle: 87, museum: "smithsonian", audience: "student",     social: "group",      duration: 90,  vibe: "deep",          language: "ja", guide: "scholarly",  stressTest: "Smithsonian in Japanese" },
  // Final comprehensive combos
  { cycle: 88, museum: "prado",       audience: "family",      social: "family",     duration: 60,  vibe: "highlights",    language: "fr", guide: "playful",   stressTest: "Prado family tour in French" },
  { cycle: 89, museum: "rijks",       audience: "enthusiast",  social: "friends",    duration: 90,  vibe: "deep",          language: "de", guide: "dramatic",  stressTest: "Rijks deep tour in German" },
  { cycle: 90, museum: "louvre",      audience: "expert",      social: "solo",       duration: 120, vibe: "deep",          language: "ar", guide: "scholarly",  stressTest: "Louvre expert tour in Arabic" },
];

// ═══════════════════════════════════════════════════════════════════════════
// Q&A QUESTIONS BY AUDIENCE TYPE
// ═══════════════════════════════════════════════════════════════════════════

const QA_QUESTIONS: Record<string, string[]> = {
  casual:       ["Who painted this?", "When was this made?", "Why is this important?", "Tell me more about this"],
  enthusiast:   ["What technique was used here?", "How does this relate to the broader movement?", "What influenced this artist?"],
  expert:       ["What's the provenance of this piece?", "How does this compare to the artist's earlier work?", "What conservation challenges does this present?"],
  scholar:      ["What scholarly debate surrounds this work?", "What are the competing attributions?", "How has interpretation of this evolved?"],
  family:       ["Can you explain this in simpler terms?", "What would kids find interesting here?", "Is there a fun story about this?"],
  kids:         ["What's the coolest thing about this?", "Why does this look like that?", "Who made this and why?"],
  "first-timer":["What am I looking at?", "Why should I care about this?", "What does this mean?"],
  student:      ["How does this connect to what I'm learning?", "What historical context is important?", "Can you explain the symbolism?"],
};

// ═══════════════════════════════════════════════════════════════════════════
// HTTP HELPERS
// ═══════════════════════════════════════════════════════════════════════════

async function apiCall(
  method: "GET" | "POST",
  path: string,
  body?: unknown,
  visitorId?: string,
): Promise<{ status: number; body: any; durationMs: number }> {
  const url = `${BASE_URL}${path}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (visitorId) headers["x-visitor-id"] = visitorId;

  const start = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const durationMs = Date.now() - start;

    let resBody: any;
    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      resBody = await res.json();
    } else {
      resBody = await res.text();
    }

    return { status: res.status, body: resBody, durationMs };
  } catch (err: any) {
    clearTimeout(timeout);
    const durationMs = Date.now() - start;
    return {
      status: 0,
      body: { error: err.message || String(err) },
      durationMs,
    };
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// STEP IMPLEMENTATIONS
// ═══════════════════════════════════════════════════════════════════════════

async function step1_museumResolve(config: CycleConfig, visitorId: string): Promise<StepResult> {
  const start = Date.now();
  try {
    // POST /api/museum/resolve with no query to get all museums
    const { status, body, durationMs } = await apiCall("POST", "/api/museum/resolve", { query: "" }, visitorId);

    if (status !== 200) {
      return { step: "MUSEUM_RESOLVE", passed: false, statusCode: status, error: `HTTP ${status}: ${JSON.stringify(body).slice(0, 500)}`, durationMs };
    }

    if (!body.success) {
      return { step: "MUSEUM_RESOLVE", passed: false, statusCode: status, error: `Response not successful: ${body.error || "unknown"}`, responseBody: body, durationMs };
    }

    if (!Array.isArray(body.museums) || body.museums.length === 0) {
      return { step: "MUSEUM_RESOLVE", passed: false, statusCode: status, error: "museums array is empty", responseBody: body, durationMs };
    }

    // Check if target museum is in the list
    const targetMuseum = body.museums.find((m: any) => m.id === config.museum);
    if (!targetMuseum) {
      // Try common aliases
      const aliases: Record<string, string> = { british: "british-museum" };
      const alias = aliases[config.museum];
      const aliasMuseum = alias ? body.museums.find((m: any) => m.id === alias) : null;
      if (!aliasMuseum) {
        return {
          step: "MUSEUM_RESOLVE", passed: false, statusCode: status,
          error: `Target museum "${config.museum}" not found in ${body.museums.length} resolved museums. Available: ${body.museums.map((m: any) => m.id).slice(0, 20).join(", ")}`,
          durationMs,
        };
      }
    }

    return {
      step: "MUSEUM_RESOLVE", passed: true, statusCode: status,
      details: `Found ${body.museums.length} museums, target "${config.museum}" present`,
      responseBody: body,
      durationMs,
    };
  } catch (err: any) {
    return { step: "MUSEUM_RESOLVE", passed: false, error: `Exception: ${err.message}`, durationMs: Date.now() - start };
  }
}

async function step2_museumSync(config: CycleConfig, visitorId: string): Promise<StepResult> {
  const start = Date.now();
  try {
    const { status, body, durationMs } = await apiCall("POST", "/api/museum/sync", {
      museumId: config.museum,
      forceRefresh: false,
    }, visitorId);

    if (status !== 200) {
      return { step: "MUSEUM_SYNC", passed: false, statusCode: status, error: `HTTP ${status}: ${JSON.stringify(body).slice(0, 500)}`, durationMs };
    }

    if (!body.success) {
      return { step: "MUSEUM_SYNC", passed: false, statusCode: status, error: `Sync failed: ${body.error || "unknown"}`, responseBody: body, durationMs };
    }

    // Check that museum data has sections/galleries
    const museum = body.museum;
    if (!museum) {
      return { step: "MUSEUM_SYNC", passed: false, statusCode: status, error: "No museum data in response", responseBody: body, durationMs };
    }

    const hasSections = museum.sections && museum.sections.length > 0;
    const hasGalleries = museum.galleries && museum.galleries.length > 0;

    if (!hasSections && !hasGalleries) {
      return {
        step: "MUSEUM_SYNC", passed: false, statusCode: status,
        error: `Museum "${config.museum}" has no sections or galleries in sync response`,
        responseBody: body,
        durationMs,
      };
    }

    return {
      step: "MUSEUM_SYNC", passed: true, statusCode: status,
      details: `Museum "${museum.name || config.museum}" synced: ${hasSections ? museum.sections?.length + " sections" : ""}${hasGalleries ? museum.galleries?.length + " galleries" : ""}`,
      responseBody: body,
      durationMs,
    };
  } catch (err: any) {
    return { step: "MUSEUM_SYNC", passed: false, error: `Exception: ${err.message}`, durationMs: Date.now() - start };
  }
}

async function step3_tourGeneration(config: CycleConfig, visitorId: string): Promise<StepResult & { visitPlan?: any }> {
  const start = Date.now();
  try {
    const interests = getInterestsForAudience(config.audience);
    const { status, body, durationMs } = await apiCall("POST", "/api/tour/generate", {
      museumId: config.museum,
      preferences: {
        duration: config.duration,
        vibe: config.vibe,
        audienceType: config.audience,
        socialMode: config.social,
        guideCharacter: config.guide,
        language: config.language,
        interests,
      },
    }, visitorId);

    if (status !== 200) {
      const errorMsg = typeof body === "object" ? (body.error || body.pipelineFailure?.reason || JSON.stringify(body).slice(0, 500)) : String(body).slice(0, 500);
      return { step: "TOUR_GENERATION", passed: false, statusCode: status, error: `HTTP ${status}: ${errorMsg}`, responseBody: body, durationMs };
    }

    if (!body.success) {
      return { step: "TOUR_GENERATION", passed: false, statusCode: status, error: `Generation failed: ${body.error || "unknown"}`, responseBody: body, durationMs };
    }

    const vp = body.visitPlan;
    if (!vp) {
      return { step: "TOUR_GENERATION", passed: false, statusCode: status, error: "No visitPlan in response", responseBody: body, durationMs };
    }

    // Validate stops
    const stops = vp.stops;
    if (!Array.isArray(stops) || stops.length < 5) {
      return { step: "TOUR_GENERATION", passed: false, statusCode: status, error: `Tour has only ${stops?.length || 0} stops (need at least 5)`, responseBody: body, durationMs };
    }

    // Validate each stop
    const stopErrors: string[] = [];
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i];
      if (!s.title) stopErrors.push(`Stop ${i}: missing title`);
      if (!s.shortSpokenText || s.shortSpokenText.trim().split(/\s+/).length < 20) {
        stopErrors.push(`Stop ${i} ("${s.title || "?"}"): shortSpokenText too short (${s.shortSpokenText?.trim().split(/\s+/).length || 0} words, need 20+)`);
      }
      if (!s.sectionHint) stopErrors.push(`Stop ${i}: missing sectionHint`);
      // Gallery narration policy: title should NOT be just "Gallery X"
      if (/^Gallery\s+\d+$/i.test(s.title || "")) {
        stopErrors.push(`Stop ${i}: title "${s.title}" violates gallery narration policy`);
      }
      // Meaning over facts: shortSpokenText should not start with dates/dimensions
      if (s.shortSpokenText && /^(In\s+\d{3,4}|This\s+\d+\s*(x|×|cm|mm|inch)|Oil\s+on\s+canvas)/i.test(s.shortSpokenText.trim())) {
        stopErrors.push(`Stop ${i}: shortSpokenText starts with dates/dimensions (violates meaning-over-facts)`);
      }
    }

    if (stopErrors.length > 0) {
      return { step: "TOUR_GENERATION", passed: false, statusCode: status, error: `Stop validation errors:\n  ${stopErrors.join("\n  ")}`, responseBody: body, durationMs, visitPlan: vp };
    }

    return {
      step: "TOUR_GENERATION", passed: true, statusCode: status,
      details: `Generated tour: ${stops.length} stops, ${vp.estimatedDurationMin || "?"}min estimated`,
      responseBody: body,
      durationMs,
      visitPlan: vp,
    };
  } catch (err: any) {
    return { step: "TOUR_GENERATION", passed: false, error: `Exception: ${err.message}`, durationMs: Date.now() - start };
  }
}

async function step4_ttsRequest(config: CycleConfig, visitorId: string, visitPlan: any): Promise<StepResult> {
  const start = Date.now();
  if (!visitPlan || !visitPlan.stops || !visitPlan.stops[0]) {
    return { step: "TTS_REQUEST", passed: false, error: "No visit plan / stops to test TTS with", durationMs: 0 };
  }

  const firstStop = visitPlan.stops[0];
  try {
    const { status, body, durationMs } = await apiCall("POST", "/api/voice/tts", {
      text: firstStop.shortSpokenText || "Welcome to the museum tour.",
      language: config.language,
      guideCharacter: config.guide,
      stopId: firstStop.id,
    }, visitorId);

    // TTS may fail gracefully if API keys aren't set — verify graceful degradation
    if (status === 0) {
      return { step: "TTS_REQUEST", passed: false, error: "TTS endpoint unreachable", durationMs };
    }

    if (status >= 500) {
      // Check if error message offers text-only fallback
      const errorMsg = typeof body === "object" ? (body.error || JSON.stringify(body).slice(0, 300)) : String(body).slice(0, 300);
      const offersTextOnly = errorMsg.toLowerCase().includes("text") || errorMsg.toLowerCase().includes("fallback");
      return {
        step: "TTS_REQUEST",
        passed: offersTextOnly, // Graceful degradation is acceptable
        statusCode: status,
        error: offersTextOnly ? undefined : `TTS failed without graceful degradation: ${errorMsg}`,
        details: offersTextOnly ? `TTS unavailable but graceful degradation offered: ${errorMsg}` : undefined,
        durationMs,
      };
    }

    if (status === 200 && body) {
      // Check response doesn't reference browser TTS
      const bodyStr = JSON.stringify(body);
      if (bodyStr.includes("speechSynthesis") || bodyStr.includes("SpeechSynthesisUtterance")) {
        return { step: "TTS_REQUEST", passed: false, statusCode: status, error: "TTS response references forbidden browser TTS (speechSynthesis)", durationMs };
      }
      return {
        step: "TTS_REQUEST", passed: true, statusCode: status,
        details: `TTS returned ${status}: provider=${body.provider || body.ttsProvider || "unknown"}`,
        durationMs,
      };
    }

    // Non-200, non-500: might be 400, 422 etc
    const errorMsg = typeof body === "object" ? (body.error || JSON.stringify(body).slice(0, 300)) : String(body).slice(0, 300);
    return {
      step: "TTS_REQUEST",
      passed: status === 200,
      statusCode: status,
      error: status !== 200 ? `TTS returned ${status}: ${errorMsg}` : undefined,
      details: status === 200 ? "TTS success" : undefined,
      durationMs,
    };
  } catch (err: any) {
    return { step: "TTS_REQUEST", passed: false, error: `Exception: ${err.message}`, durationMs: Date.now() - start };
  }
}

async function step5_qaInteraction(config: CycleConfig, visitorId: string, visitPlan: any): Promise<StepResult> {
  const start = Date.now();
  if (!visitPlan || !visitPlan.stops || !visitPlan.stops[0]) {
    return { step: "QA_INTERACTION", passed: false, error: "No visit plan / stops to test Q&A with", durationMs: 0 };
  }

  const questions = QA_QUESTIONS[config.audience] || QA_QUESTIONS.casual;
  const question = questions[Math.floor(Math.random() * questions.length)];
  const firstStop = visitPlan.stops[0];

  try {
    const { status, body, durationMs } = await apiCall("POST", "/api/qa", {
      question,
      museumId: config.museum,
      visitPlanId: visitPlan.id,
      currentStopId: firstStop.id,
      language: config.language,
    }, visitorId);

    if (status === 0) {
      return { step: "QA_INTERACTION", passed: false, error: "QA endpoint unreachable", durationMs };
    }

    if (status >= 500) {
      return { step: "QA_INTERACTION", passed: false, statusCode: status, error: `QA returned ${status}: ${JSON.stringify(body).slice(0, 500)}`, durationMs };
    }

    // Q&A might require API keys; graceful degradation is OK
    if (status >= 400) {
      const errorMsg = typeof body === "object" ? body.error : String(body).slice(0, 300);
      // If it's a clear "no API key" or "not configured" error, that's acceptable graceful degradation
      const isApiKeyIssue = /api.?key|not.?configured|openai|anthropic|unauthorized/i.test(errorMsg || "");
      return {
        step: "QA_INTERACTION",
        passed: isApiKeyIssue,
        statusCode: status,
        error: isApiKeyIssue ? undefined : `QA failed: ${errorMsg}`,
        details: isApiKeyIssue ? `QA unavailable (API key not configured) - graceful degradation OK` : undefined,
        durationMs,
      };
    }

    if (!body.success && body.error) {
      return { step: "QA_INTERACTION", passed: false, statusCode: status, error: `QA not successful: ${body.error}`, durationMs };
    }

    return {
      step: "QA_INTERACTION", passed: true, statusCode: status,
      details: `QA answered: "${(body.answer || "").slice(0, 100)}..."`,
      durationMs,
    };
  } catch (err: any) {
    return { step: "QA_INTERACTION", passed: false, error: `Exception: ${err.message}`, durationMs: Date.now() - start };
  }
}

async function step6_session(config: CycleConfig, visitorId: string): Promise<StepResult> {
  const start = Date.now();
  try {
    const { status, body, durationMs } = await apiCall("GET", "/api/session", undefined, visitorId);

    if (status === 0) {
      return { step: "SESSION_CHECK", passed: false, error: "Session endpoint unreachable", durationMs };
    }

    // Session may not exist for QA visitors — that's fine
    if (status === 404 || (status === 200 && !body.session)) {
      return { step: "SESSION_CHECK", passed: true, statusCode: status, details: "No session exists yet (expected for QA visitor)", durationMs };
    }

    if (status >= 500) {
      return { step: "SESSION_CHECK", passed: false, statusCode: status, error: `Session check crashed: ${JSON.stringify(body).slice(0, 300)}`, durationMs };
    }

    return {
      step: "SESSION_CHECK", passed: true, statusCode: status,
      details: `Session status: ${status}`,
      durationMs,
    };
  } catch (err: any) {
    return { step: "SESSION_CHECK", passed: false, error: `Exception: ${err.message}`, durationMs: Date.now() - start };
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

function getInterestsForAudience(audience: string): string[] {
  const map: Record<string, string[]> = {
    casual:       ["painting", "sculpture", "history"],
    enthusiast:   ["technique", "art-history", "movements", "composition"],
    expert:       ["provenance", "conservation", "attribution", "technical-analysis"],
    scholar:      ["historiography", "critical-theory", "iconography", "patronage"],
    family:       ["stories", "colors", "animals", "adventure"],
    kids:         ["cool-stuff", "animals", "action", "colors"],
    "first-timer":["famous-works", "highlights", "basics"],
    student:      ["art-history", "context", "symbolism", "influence"],
  };
  return map[audience] || map.casual;
}

// ═══════════════════════════════════════════════════════════════════════════
// CYCLE RUNNER
// ═══════════════════════════════════════════════════════════════════════════

async function runCycle(config: CycleConfig): Promise<CycleResult> {
  const visitorId = `qa-visitor-cycle${config.cycle}-${Date.now()}`;
  console.log(`\n${"═".repeat(70)}`);
  console.log(`CYCLE ${config.cycle}: ${config.museum} | ${config.audience} | ${config.social} | ${config.duration}min | ${config.vibe} | ${config.language} | ${config.guide}`);
  if (config.stressTest) console.log(`  🔬 STRESS: ${config.stressTest}`);
  if (config.expectGracefulFailAt) console.log(`  ⚠️  Expected graceful failure at: ${config.expectGracefulFailAt}`);
  console.log(`${"═".repeat(70)}`);

  const steps: StepResult[] = [];
  let visitPlan: any = null;

  // Helper: check if a step failure is expected (graceful degradation test)
  const isExpectedFail = (stepName: string): boolean =>
    config.expectGracefulFailAt === stepName;

  // Step 1: Museum Resolution
  console.log(`  [Step 1] Museum resolution...`);
  const s1 = await step1_museumResolve(config, visitorId);
  steps.push(s1);
  logStep(s1);
  if (!s1.passed) {
    if (isExpectedFail("MUSEUM_RESOLVE")) {
      console.log(`    ⚠️  Expected failure — graceful degradation confirmed`);
      return buildResult(config, steps, true); // count as pass
    }
    return buildResult(config, steps);
  }

  // Step 2: Museum Sync
  console.log(`  [Step 2] Museum sync...`);
  const s2 = await step2_museumSync(config, visitorId);
  steps.push(s2);
  logStep(s2);
  if (!s2.passed) {
    if (isExpectedFail("MUSEUM_SYNC")) {
      // Verify it failed gracefully (not a 500 crash)
      const crashed = s2.statusCode !== undefined && s2.statusCode >= 500;
      if (crashed) {
        console.log(`    ❌ Expected graceful failure but got HTTP ${s2.statusCode} crash!`);
        return buildResult(config, steps);
      }
      console.log(`    ⚠️  Expected failure — graceful degradation confirmed`);
      return buildResult(config, steps, true); // count as pass
    }
    return buildResult(config, steps);
  }

  // Step 3: Tour Generation (the big one)
  console.log(`  [Step 3] Tour generation...`);
  const s3 = await step3_tourGeneration(config, visitorId) as StepResult & { visitPlan?: any };
  visitPlan = s3.visitPlan;
  steps.push(s3);
  logStep(s3);
  if (!s3.passed) {
    if (isExpectedFail("TOUR_GENERATION")) {
      const crashed = s3.statusCode !== undefined && s3.statusCode >= 500;
      if (crashed) {
        console.log(`    ❌ Expected graceful failure but got HTTP ${s3.statusCode} crash!`);
        return buildResult(config, steps);
      }
      console.log(`    ⚠️  Expected failure — graceful degradation confirmed`);
      return buildResult(config, steps, true);
    }
    return buildResult(config, steps);
  }

  // Step 4: TTS Request
  console.log(`  [Step 4] TTS request...`);
  const s4 = await step4_ttsRequest(config, visitorId, visitPlan);
  steps.push(s4);
  logStep(s4);
  // TTS failure doesn't block further steps

  // Step 5: Q&A Interaction
  console.log(`  [Step 5] Q&A interaction...`);
  const s5 = await step5_qaInteraction(config, visitorId, visitPlan);
  steps.push(s5);
  logStep(s5);
  // Q&A failure doesn't block further steps

  // Step 6: Session Management
  console.log(`  [Step 6] Session check...`);
  const s6 = await step6_session(config, visitorId);
  steps.push(s6);
  logStep(s6);

  return buildResult(config, steps);
}

function logStep(result: StepResult) {
  const icon = result.passed ? "✅" : "❌";
  const time = `${result.durationMs}ms`;
  if (result.passed) {
    console.log(`    ${icon} ${result.step} [${time}] ${result.details || ""}`);
  } else {
    console.log(`    ${icon} ${result.step} [${time}] ERROR: ${result.error}`);
  }
}

function buildResult(config: CycleConfig, steps: StepResult[], forcePass = false): CycleResult {
  const allPassed = steps.every(s => s.passed);
  const passed = allPassed || forcePass;
  const firstFailure = steps.find(s => !s.passed);
  return {
    cycle: config.cycle,
    config,
    steps,
    passed,
    firstFailure: firstFailure && !forcePass ? { step: firstFailure.step, error: firstFailure.error || "unknown" } : undefined,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════

async function main() {
  const args = process.argv.slice(2);
  let fromCycle = 1;
  let toCycle = 30;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--cycle") { fromCycle = toCycle = parseInt(args[i + 1]); i++; }
    if (args[i] === "--from") { fromCycle = parseInt(args[i + 1]); i++; }
    if (args[i] === "--to") { toCycle = parseInt(args[i + 1]); i++; }
  }

  console.log(`\n${"╔".padEnd(69, "═")}╗`);
  console.log(`║ MuseStream QA Agent — 30-Cycle Bug Crusher ${"".padEnd(24)}║`);
  console.log(`║ Running cycles ${fromCycle}-${toCycle} against ${BASE_URL} ${"".padEnd(Math.max(0, 35 - BASE_URL.length))}║`);
  console.log(`${"╚".padEnd(69, "═")}╝\n`);

  // Check server is reachable
  try {
    const res = await fetch(`${BASE_URL}/api/ping`, { method: "HEAD" }).catch(() => null);
    if (!res || !res.ok) {
      // Try the main page
      const res2 = await fetch(BASE_URL).catch(() => null);
      if (!res2 || !res2.ok) {
        console.error("❌ Dev server not reachable at", BASE_URL);
        console.error("   Start it with: npx next dev");
        process.exit(1);
      }
    }
    console.log(`✅ Dev server reachable at ${BASE_URL}\n`);
  } catch {
    console.error("❌ Dev server not reachable at", BASE_URL);
    process.exit(1);
  }

  const results: CycleResult[] = [];

  for (const config of CYCLES) {
    if (config.cycle < fromCycle || config.cycle > toCycle) continue;
    const result = await runCycle(config);
    results.push(result);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SUMMARY REPORT
  // ═══════════════════════════════════════════════════════════════════════
  console.log(`\n${"═".repeat(70)}`);
  console.log(`QA AGENT REPORT — ${results.length} CYCLES COMPLETE`);
  console.log(`${"═".repeat(70)}`);

  const passing = results.filter(r => r.passed).length;
  const failing = results.filter(r => !r.passed).length;

  console.log(`PASSING CYCLES: ${passing}/${results.length}`);
  console.log(`FAILING CYCLES: ${failing}/${results.length}`);

  // Graceful degradation passes
  const gracefulDegradations = results.filter(r => r.passed && r.config.expectGracefulFailAt);
  if (gracefulDegradations.length > 0) {
    console.log(`GRACEFUL DEGRADATIONS: ${gracefulDegradations.length} (museums without data handled correctly)`);
  }

  if (failing > 0) {
    console.log(`\n${"─".repeat(40)}`);
    console.log(`FAILURES:`);
    console.log(`${"─".repeat(40)}`);
    for (const r of results.filter(r => !r.passed)) {
      const stress = r.config.stressTest ? ` [STRESS: ${r.config.stressTest}]` : "";
      console.log(`  Cycle ${r.cycle} (${r.config.museum}/${r.config.audience}/${r.config.vibe}${stress}): ${r.firstFailure?.step} — ${r.firstFailure?.error?.slice(0, 200)}`);
    }
  }

  // Stress test summary
  const stressTests = results.filter(r => r.config.stressTest);
  if (stressTests.length > 0) {
    console.log(`\n${"─".repeat(40)}`);
    console.log(`STRESS TESTS: ${stressTests.filter(r => r.passed).length}/${stressTests.length} passed`);
    console.log(`${"─".repeat(40)}`);
    for (const r of stressTests) {
      const icon = r.passed ? "✅" : "❌";
      console.log(`  ${icon} Cycle ${r.cycle}: ${r.config.stressTest}`);
      if (!r.passed) console.log(`     → ${r.firstFailure?.step}: ${r.firstFailure?.error?.slice(0, 150)}`);
    }
  }

  // Coverage summary
  const museumsTested = [...new Set(results.map(r => r.config.museum))];
  const langsTested = [...new Set(results.map(r => r.config.language))];
  const audiencesTested = [...new Set(results.map(r => r.config.audience))];
  const socialModes = [...new Set(results.map(r => r.config.social))];
  const vibes = [...new Set(results.map(r => r.config.vibe))];

  console.log(`\n${"─".repeat(40)}`);
  console.log(`COVERAGE:`);
  console.log(`  Museums tested (${museumsTested.length}): ${museumsTested.join(", ")}`);
  console.log(`  Languages tested (${langsTested.length}): ${langsTested.join(", ")}`);
  console.log(`  Audience types (${audiencesTested.length}): ${audiencesTested.join(", ")}`);
  console.log(`  Social modes (${socialModes.length}): ${socialModes.join(", ")}`);
  console.log(`  Tour vibes (${vibes.length}): ${vibes.join(", ")}`);
  console.log(`${"═".repeat(70)}`);

  // Exit with error code if any failures
  process.exit(failing > 0 ? 1 : 0);
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});
