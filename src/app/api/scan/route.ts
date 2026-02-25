import { NextRequest, NextResponse } from "next/server";
import { createWorker } from "tesseract.js";
import { prisma } from "@/lib/db";
import { handleDbError } from "@/lib/db-errors";
import { getSyncedMuseum } from "@/lib/providers";
import { checkRateLimit, commitRateLimitTicket, isRateLimited, RATE_LIMIT_SCAN } from "@/lib/rate-limit";
import type { Language } from "@/lib/i18n/languages";
import { searchAndNarrate, cleanOcrForSearch } from "@/lib/scan/wikipedia-search";
import { searchByImage, type ImageFingerprint } from "@/lib/scan/image-search";

// =============================================================================
// TYPES
// =============================================================================

export interface ScanMatch {
  type: "stop" | "exhibit" | "section" | "db-artwork" | "wikipedia";
  id: string;
  title: string;
  description: string;
  confidence: number;
  context?: string;
  /** Whether this match is on the current tour */
  isOnTour?: boolean;
  /** Artist name (for db-artwork matches) */
  artist?: string;
  /** Accession number (for db-artwork matches) */
  accessionNumber?: string;
  /** Source of the recognition */
  recognitionSource?: "ocr" | "vision" | "combined" | "wikipedia" | "image";
  /** Wikipedia URL (for wikipedia matches) */
  sourceUrl?: string;
}

interface ScanResponse {
  success: boolean;
  ocrText?: string;
  /** Vision API description (if used) */
  visionDescription?: string;
  matches?: ScanMatch[];
  /** Serendipity offer for off-tour exhibits */
  serendipityOffer?: {
    artworkTitle: string;
    briefExplanation: string;
    canAddToTour: boolean;
    /** Wikipedia source URL */
    sourceUrl?: string;
    /** Guide-voiced spoken explanation */
    spokenExplanation?: string;
  };
  /** Whether the scan was recorded as a discovery */
  isDiscovery?: boolean;
  error?: string;
}

// =============================================================================
// LANGUAGE MAPPING (Tour Language → Tesseract Language Code)
// =============================================================================

export const TESSERACT_LANG_MAP: Record<string, string> = {
  en: "eng",
  es: "spa",
  fr: "fra",
  de: "deu",
  he: "heb",
  zh: "chi_sim",
  ja: "jpn",
  ar: "ara",
};

/**
 * Build the Tesseract language string for multi-language OCR.
 * Museum labels often have text in 2-3 languages (local + English).
 * Returns e.g. "eng+fra" for a French tour.
 */
export function buildOcrLangString(tourLang: string): string {
  const tessLang = TESSERACT_LANG_MAP[tourLang];
  if (!tessLang || tessLang === "eng") return "eng";
  return `eng+${tessLang}`;
}

// =============================================================================
// NOISE WORDS (filtered before comparison)
// =============================================================================

const NOISE_WORDS = new Set([
  // Dates and dimensions
  "ca", "c", "circa", "cm", "mm", "in", "ft", "x",
  // Medium descriptors
  "oil", "canvas", "paper", "wood", "bronze", "marble", "ink",
  "watercolor", "watercolour", "tempera", "acrylic", "gouache",
  "lithograph", "etching", "engraving", "photograph", "print",
  // Common museum label words
  "collection", "gift", "bequest", "purchase", "fund",
  "museum", "gallery", "accession", "inv", "no", "cat",
  "acquired", "donated", "lent", "loan",
  // Articles and prepositions
  "the", "a", "an", "of", "on", "in", "at", "by", "for", "to",
  "and", "or", "with", "from", "le", "la", "les", "de", "du",
  "des", "un", "une", "el", "los", "las", "del", "al",
  "der", "die", "das", "von", "und", "den", "dem",
]);

function filterNoiseWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s\u0590-\u05FF\u0600-\u06FF\u4E00-\u9FFF\u3040-\u309F\u30A0-\u30FF]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !NOISE_WORDS.has(w) && !/^\d+$/.test(w));
}

// =============================================================================
// SIMILARITY ALGORITHMS
// =============================================================================

/**
 * Normalized Levenshtein distance for short strings (< 50 chars).
 * Returns 0.0 (no similarity) to 1.0 (identical).
 */
export function levenshteinSimilarity(a: string, b: string): number {
  const s1 = a.toLowerCase().trim();
  const s2 = b.toLowerCase().trim();

  if (s1 === s2) return 1.0;
  if (s1.length === 0 || s2.length === 0) return 0.0;

  const maxLen = Math.max(s1.length, s2.length);

  // Dynamic programming edit distance
  const prev = new Array(s2.length + 1);
  const curr = new Array(s2.length + 1);

  for (let j = 0; j <= s2.length; j++) prev[j] = j;

  for (let i = 1; i <= s1.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= s2.length; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,      // deletion
        curr[j - 1] + 1,  // insertion
        prev[j - 1] + cost, // substitution
      );
    }
    for (let j = 0; j <= s2.length; j++) prev[j] = curr[j];
  }

  const distance = prev[s2.length];
  return 1 - distance / maxLen;
}

/**
 * TF-IDF cosine similarity for longer text (>= 50 chars).
 * Better for matching museum label descriptions against database entries.
 */
export function tfidfCosineSimilarity(text1: string, text2: string): number {
  const words1 = filterNoiseWords(text1);
  const words2 = filterNoiseWords(text2);

  if (words1.length === 0 || words2.length === 0) return 0;

  // Build term frequency vectors
  const tf1 = new Map<string, number>();
  const tf2 = new Map<string, number>();

  for (const w of words1) tf1.set(w, (tf1.get(w) || 0) + 1);
  for (const w of words2) tf2.set(w, (tf2.get(w) || 0) + 1);

  // All terms
  const allTerms = new Set([...tf1.keys(), ...tf2.keys()]);

  // IDF: penalize terms that appear in both documents less
  // (simplified for 2-doc comparison)
  let dotProduct = 0;
  let magnitude1 = 0;
  let magnitude2 = 0;

  for (const term of allTerms) {
    const v1 = tf1.get(term) || 0;
    const v2 = tf2.get(term) || 0;

    // IDF weight: terms in only one doc get a slight boost
    const df = (v1 > 0 ? 1 : 0) + (v2 > 0 ? 1 : 0);
    const idf = Math.log(3 / (df + 1)) + 1; // smoothed IDF

    const w1 = v1 * idf;
    const w2 = v2 * idf;

    dotProduct += w1 * w2;
    magnitude1 += w1 * w1;
    magnitude2 += w2 * w2;
  }

  if (magnitude1 === 0 || magnitude2 === 0) return 0;

  return dotProduct / (Math.sqrt(magnitude1) * Math.sqrt(magnitude2));
}

/**
 * Hybrid similarity: Levenshtein for short text, TF-IDF for long text.
 * Also checks for substring containment as a boost.
 */
export function calculateSimilarity(text1: string, text2: string): number {
  const clean1 = text1.toLowerCase().trim();
  const clean2 = text2.toLowerCase().trim();

  if (clean1 === clean2) return 1.0;

  // Exact substring containment boost
  if (clean1.includes(clean2) || clean2.includes(clean1)) {
    const shorter = Math.min(clean1.length, clean2.length);
    const longer = Math.max(clean1.length, clean2.length);
    return 0.7 + 0.3 * (shorter / longer);
  }

  const combinedLength = clean1.length + clean2.length;

  if (combinedLength < 100) {
    return levenshteinSimilarity(clean1, clean2);
  }

  return tfidfCosineSimilarity(text1, text2);
}

// =============================================================================
// MATCH AGAINST TOUR STOPS
// =============================================================================

function matchAgainstStops(
  ocrText: string,
  stops: Array<{ id: string; title: string; sectionHint: string; shortSpokenText: string }>,
): ScanMatch[] {
  const matches: ScanMatch[] = [];

  for (const stop of stops) {
    const titleScore = calculateSimilarity(ocrText, stop.title);
    const sectionScore = calculateSimilarity(ocrText, stop.sectionHint);
    const confidence = Math.max(titleScore, sectionScore * 0.8);

    if (confidence > SCAN_MATCH_MIN_CONFIDENCE) {
      matches.push({
        type: "stop",
        id: stop.id,
        title: stop.title,
        description: stop.shortSpokenText,
        confidence,
        context: stop.sectionHint,
        isOnTour: true,
        recognitionSource: "ocr",
      });
    }
  }

  return matches.sort((a, b) => b.confidence - a.confidence);
}

// =============================================================================
// MATCH AGAINST MUSEUM PROVIDER DATA
// =============================================================================

async function matchAgainstMuseum(
  ocrText: string,
  museumId: string,
): Promise<ScanMatch[]> {
  const matches: ScanMatch[] = [];
  const museum = await getSyncedMuseum(museumId);

  if (!museum) return matches;

  for (const section of museum.sections) {
    const sectionScore = calculateSimilarity(ocrText, section.name);
    if (sectionScore > SCAN_MATCH_MIN_CONFIDENCE) {
      matches.push({
        type: "section",
        id: section.id,
        title: section.name,
        description: section.description || `This is the ${section.name} gallery.`,
        confidence: sectionScore,
        context: section.floor ? `Floor ${section.floor}` : undefined,
        isOnTour: false,
        recognitionSource: "ocr",
      });
    }

    if (section.artworks) {
      for (const artwork of section.artworks) {
        const titleScore = calculateSimilarity(ocrText, artwork.title);
        const artistScore = artwork.artist ? calculateSimilarity(ocrText, artwork.artist) : 0;
        const confidence = Math.max(titleScore, artistScore * 0.7);

        if (confidence > SCAN_MATCH_MIN_CONFIDENCE) {
          matches.push({
            type: "exhibit",
            id: artwork.id,
            title: artwork.title,
            description:
              artwork.description ||
              `This is ${artwork.title}${artwork.artist ? ` by ${artwork.artist}` : ""}.`,
            confidence,
            context: section.name,
            artist: artwork.artist,
            isOnTour: false,
            recognitionSource: "ocr",
          });
        }
      }
    }
  }

  return matches.sort((a, b) => b.confidence - a.confidence);
}

// =============================================================================
// MATCH AGAINST PRISMA DATABASE (broader search)
// =============================================================================

async function matchAgainstDatabase(
  ocrText: string,
  museumId: string,
): Promise<ScanMatch[]> {
  const matches: ScanMatch[] = [];

  try {
    const searchTerms = filterNoiseWords(ocrText).slice(0, 5);
    if (searchTerms.length === 0) return matches;

    // Build OR conditions for title, artist, and accession number
    const orConditions = searchTerms.map((term) => ({
      OR: [
        { title: { contains: term, mode: "insensitive" as const } },
        { artist: { contains: term, mode: "insensitive" as const } },
        { accessionNumber: { contains: term, mode: "insensitive" as const } },
      ],
    }));

    const dbResults = await prisma.museumObject.findMany({
      where: {
        museum: { externalId: museumId },
        isOnView: true,
        AND: orConditions.slice(0, 3),
      },
      take: 10,
      select: {
        id: true,
        title: true,
        artist: true,
        accessionNumber: true,
        description: true,
        shortDescription: true,
        department: true,
        galleryLocation: true,
        medium: true,
        date: true,
      },
    });

    for (const obj of dbResults) {
      const titleScore = calculateSimilarity(ocrText, obj.title);
      const artistScore = obj.artist ? calculateSimilarity(ocrText, obj.artist) : 0;
      const accessionScore = obj.accessionNumber
        ? calculateSimilarity(ocrText, obj.accessionNumber)
        : 0;

      const confidence = Math.max(titleScore, artistScore * 0.7, accessionScore * 0.9);

      if (confidence > SCAN_MATCH_MIN_CONFIDENCE) {
        const desc =
          obj.shortDescription ||
          obj.description ||
          `This is ${obj.title}${obj.artist ? ` by ${obj.artist}` : ""}` +
            `${obj.date ? `, ${obj.date}` : ""}.`;

        matches.push({
          type: "db-artwork",
          id: obj.id,
          title: obj.title,
          description: desc.slice(0, 500),
          confidence,
          context: obj.department || obj.galleryLocation || undefined,
          artist: obj.artist || undefined,
          accessionNumber: obj.accessionNumber || undefined,
          isOnTour: false,
          recognitionSource: "ocr",
        });
      }
    }
  } catch (err) {
    console.error("[Scan] Database search failed:", err);
  }

  return matches.sort((a, b) => b.confidence - a.confidence);
}

// =============================================================================
// VISUAL RECOGNITION (OpenAI Vision API)
// =============================================================================

const VISION_API_HOST = "api.openai.com";
const VISION_API_PATH = "/v1/chat/completions";

async function recognizeWithVision(imageBuffer: Buffer): Promise<{
  description: string;
  suggestedTitle?: string;
  suggestedArtist?: string;
} | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  try {
    const base64Image = imageBuffer.toString("base64");
    const mimeType = "image/jpeg";

    const response = await fetch(`https://${VISION_API_HOST}${VISION_API_PATH}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text:
                  "You are a museum artwork identification expert. Identify this artwork. " +
                  "Return ONLY a JSON object with these fields: " +
                  '{"title": "artwork title", "artist": "artist name or null", "description": "brief 1-sentence description"}. ' +
                  "If you cannot identify the specific artwork, describe what you see and guess the title if possible.",
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:${mimeType};base64,${base64Image}`,
                  detail: "low",
                },
              },
            ],
          },
        ],
        max_tokens: 200,
        temperature: 0.2,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      console.warn(`[Scan] Vision API returned ${response.status}`);
      return null;
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return null;

    // Parse JSON from the response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return { description: content.slice(0, 300) };
    }

    const parsed = JSON.parse(jsonMatch[0]) as {
      title?: string;
      artist?: string;
      description?: string;
    };

    return {
      description: parsed.description || content.slice(0, 300),
      suggestedTitle: parsed.title || undefined,
      suggestedArtist: parsed.artist || undefined,
    };
  } catch (err) {
    console.warn("[Scan] Vision API failed:", err);
    return null;
  }
}

// =============================================================================
// WIKIPEDIA FALLBACK SEARCH
// =============================================================================

async function searchWikipediaFallback(
  ocrText: string,
  museumId: string,
  language: Language = "en",
): Promise<ScanMatch | null> {
  try {
    const result = await searchAndNarrate(ocrText, language);
    if (!result) return null;

    return {
      type: "wikipedia",
      id: `wiki-${Date.now()}`,
      title: result.title,
      description: result.spokenExplanation,
      confidence: result.isArtwork ? 0.65 : 0.45,
      context: "Wikipedia",
      isOnTour: false,
      recognitionSource: "wikipedia",
      sourceUrl: result.url,
    };
  } catch (err) {
    console.warn("[Scan] Wikipedia fallback failed:", err);
    return null;
  }
}

// =============================================================================
// IMAGE-BASED SEARCH
// =============================================================================

async function matchByImage(
  imageBuffer: Buffer,
  museumId: string,
  visionSuggestedTitle?: string,
): Promise<ScanMatch[]> {
  const matches: ScanMatch[] = [];

  try {
    // Build a minimal fingerprint (actual downscaling would use sharp/canvas)
    const fingerprint: ImageFingerprint = {
      aHash: "0".repeat(64),
      dominantColors: [],
      brightness: 128,
      aspectRatio: 1,
    };

    const results = await searchByImage(fingerprint, museumId, visionSuggestedTitle);

    for (const result of results) {
      matches.push({
        type: "db-artwork",
        id: result.objectId,
        title: result.title,
        description: result.description || `This is ${result.title}${result.artist ? ` by ${result.artist}` : ""}.`,
        confidence: result.confidence,
        context: result.department,
        artist: result.artist,
        isOnTour: false,
        recognitionSource: "image",
      });
    }
  } catch (err) {
    console.warn("[Scan] Image-based search failed:", err);
  }

  return matches;
}

// =============================================================================
// DISCOVERY RECORDING
// =============================================================================

async function recordScanDiscovery(
  ocrText: string,
  museumId: string,
  matchSource: string,
  matchTitle?: string,
  matchUrl?: string,
): Promise<void> {
  try {
    const museumRecord = await prisma.museum.findUnique({
      where: { externalId: museumId },
      select: { id: true },
    });
    if (!museumRecord) return;

    await prisma.scanDiscovery.create({
      data: {
        museumId: museumRecord.id,
        ocrText: ocrText.slice(0, 2000),
        searchQuery: cleanOcrForSearch(ocrText).slice(0, 500),
        matchSource,
        matchTitle: matchTitle?.slice(0, 300),
        matchUrl: matchUrl?.slice(0, 500),
      },
    });
  } catch (err) {
    console.warn("[Scan] Discovery recording failed:", err);
  }
}

// =============================================================================
// SERENDIPITY OFFER
// =============================================================================

function buildSerendipityOffer(
  match: ScanMatch,
): ScanResponse["serendipityOffer"] {
  if (match.isOnTour) return undefined;

  return {
    artworkTitle: match.title,
    briefExplanation:
      match.description.length > 200
        ? match.description.slice(0, 197) + "..."
        : match.description,
    canAddToTour: true,
    sourceUrl: match.sourceUrl,
    spokenExplanation: match.type === "wikipedia" ? match.description : undefined,
  };
}

// =============================================================================
// CONSTANTS
// =============================================================================

const SCAN_MATCH_MIN_CONFIDENCE = 0.5;
const SCAN_AUTO_NARRATE_CONFIDENCE = 0.8;

// =============================================================================
// ROUTE HANDLER
// =============================================================================

/**
 * POST /api/scan
 *
 * Accepts FormData with:
 *   - image: File (JPEG, PNG, WebP, GIF; max 10MB)
 *   - museumId: string
 *   - visitPlanId?: string
 *   - ocrLang?: string (tour language: en, es, fr, de, he, zh, ja, ar)
 *   - manualText?: string (manual text entry — bypasses image requirement)
 *   - useVision?: "true" (enable visual recognition)
 */
export async function POST(request: NextRequest): Promise<NextResponse<ScanResponse>> {
  const rlResult = checkRateLimit(request, RATE_LIMIT_SCAN);
  if (isRateLimited(rlResult)) return rlResult as NextResponse<ScanResponse>;
  const rateLimitTicket = rlResult;

  try {
    const museumId = request.nextUrl.searchParams.get("museumId");
    const visitPlanId = request.nextUrl.searchParams.get("visitPlanId");
    const tourLanguage = request.nextUrl.searchParams.get("ocrLang") || "en";
    const useVision = request.nextUrl.searchParams.get("useVision") === "true";
    const manualText = request.nextUrl.searchParams.get("manualText");

    if (!museumId || !/^[a-zA-Z0-9_-]{1,100}$/.test(museumId)) {
      return NextResponse.json(
        { success: false, error: "Valid museumId is required" },
        { status: 400 },
      );
    }

    // ── Manual text entry path (no image needed) ──
    if (manualText && manualText.trim().length >= 2) {
      const searchText = manualText.trim();
      const allMatches: ScanMatch[] = [];

      if (visitPlanId) {
        const visitPlan = await prisma.visitPlan.findUnique({
          where: { id: visitPlanId },
          include: { stops: { orderBy: { order: "asc" } } },
        });
        if (visitPlan) {
          allMatches.push(...matchAgainstStops(
            searchText,
            visitPlan.stops.map((s) => ({
              id: s.id, title: s.title, sectionHint: s.sectionHint, shortSpokenText: s.shortSpokenText,
            })),
          ));
        }
      }

      const [museumMatches, dbMatches] = await Promise.all([
        matchAgainstMuseum(searchText, museumId),
        matchAgainstDatabase(searchText, museumId),
      ]);
      allMatches.push(...museumMatches, ...dbMatches);

      // Wikipedia fallback for manual text too
      let isDiscovery = false;
      if (allMatches.length === 0 && searchText.length >= 5) {
        const wikiMatch = await searchWikipediaFallback(
          searchText, museumId, tourLanguage as Language,
        );
        if (wikiMatch) {
          allMatches.push(wikiMatch);
          recordScanDiscovery(searchText, museumId, "wikipedia", wikiMatch.title, wikiMatch.sourceUrl).catch(() => {});
          isDiscovery = true;
        } else {
          recordScanDiscovery(searchText, museumId, "none").catch(() => {});
          isDiscovery = true;
        }
      }

      const uniqueMatches = new Map<string, ScanMatch>();
      for (const match of allMatches) {
        const key = `${match.type}-${match.title.toLowerCase().trim()}`;
        const existing = uniqueMatches.get(key);
        if (!existing || match.confidence > existing.confidence) {
          uniqueMatches.set(key, match);
        }
      }

      const topMatches = Array.from(uniqueMatches.values())
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, 5);

      const bestOffTour = topMatches.find((m) => !m.isOnTour);

      commitRateLimitTicket(rateLimitTicket);
      return NextResponse.json({
        success: true,
        ocrText: searchText,
        matches: topMatches,
        serendipityOffer: bestOffTour ? buildSerendipityOffer(bestOffTour) : undefined,
        isDiscovery,
      });
    }

    const formData = await request.formData();
    const imageFile = formData.get("image") as File | null;

    if (!imageFile) {
      return NextResponse.json(
        { success: false, error: "No image provided" },
        { status: 400 },
      );
    }

    const MAX_FILE_SIZE = 10 * 1024 * 1024;
    if (imageFile.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: "Image too large. Maximum 10MB." },
        { status: 400 },
      );
    }

    const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!ALLOWED_TYPES.includes(imageFile.type)) {
      return NextResponse.json(
        { success: false, error: "Invalid file type. Accepted: JPEG, PNG, WebP, GIF." },
        { status: 400 },
      );
    }

    const arrayBuffer = await imageFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // ── Visual recognition (parallel with OCR) ──
    const visionPromise = useVision ? recognizeWithVision(buffer) : Promise.resolve(null);

    // ── OCR with multi-language support ──
    const ocrLangString = buildOcrLangString(tourLanguage);
    const worker = await createWorker(ocrLangString, 1, {
      logger: process.env.NODE_ENV === "development"
        ? (m: unknown) => console.log("[OCR]", m)
        : undefined,
    });

    const { data: { text } } = await worker.recognize(buffer);
    await worker.terminate();

    const ocrText = text.trim();

    // Wait for vision result
    const visionResult = await visionPromise;

    // Combine OCR text with vision-suggested title for broader matching
    let searchText = ocrText;
    if (visionResult?.suggestedTitle) {
      searchText = `${ocrText} ${visionResult.suggestedTitle}`;
    }

    if ((!ocrText || ocrText.length < 3) && !visionResult) {
      commitRateLimitTicket(rateLimitTicket);
      return NextResponse.json({ success: true, ocrText: "", matches: [] });
    }

    // ── Collect matches from all sources in parallel ──
    const allMatches: ScanMatch[] = [];

    // Source 1: Tour stops
    if (visitPlanId) {
      const visitPlan = await prisma.visitPlan.findUnique({
        where: { id: visitPlanId },
        include: { stops: { orderBy: { order: "asc" } } },
      });

      if (visitPlan) {
        const stopMatches = matchAgainstStops(
          searchText,
          visitPlan.stops.map((s) => ({
            id: s.id,
            title: s.title,
            sectionHint: s.sectionHint,
            shortSpokenText: s.shortSpokenText,
          })),
        );
        allMatches.push(...stopMatches);
      }
    }

    // Source 2 & 3: Museum provider data + Prisma database (parallel)
    const [museumMatches, dbMatches] = await Promise.all([
      matchAgainstMuseum(searchText, museumId),
      matchAgainstDatabase(searchText, museumId),
    ]);
    allMatches.push(...museumMatches);
    allMatches.push(...dbMatches);

    // Source 4: Vision-based match (if we got a title from vision but no OCR match)
    if (visionResult?.suggestedTitle && allMatches.length === 0) {
      const visionMatches = await matchAgainstDatabase(visionResult.suggestedTitle, museumId);
      for (const m of visionMatches) {
        m.recognitionSource = "vision";
        m.confidence *= 0.9;
      }
      allMatches.push(...visionMatches);
    }

    // Source 5: Image-based search (vision title → DB lookup)
    if (visionResult?.suggestedTitle && useVision) {
      const imageMatches = await matchByImage(buffer, museumId, visionResult.suggestedTitle);
      for (const m of imageMatches) {
        if (!allMatches.some((e) => e.title.toLowerCase() === m.title.toLowerCase())) {
          allMatches.push(m);
        }
      }
    }

    // Source 6: Wikipedia fallback — only if no local matches found
    let isDiscovery = false;
    if (allMatches.length === 0 && searchText.length >= 5) {
      const wikiMatch = await searchWikipediaFallback(
        searchText,
        museumId,
        tourLanguage as Language,
      );
      if (wikiMatch) {
        allMatches.push(wikiMatch);
        // Record as discovery for future enrichment
        recordScanDiscovery(
          ocrText, museumId, "wikipedia",
          wikiMatch.title, wikiMatch.sourceUrl,
        ).catch(() => {});
        isDiscovery = true;
      } else {
        // No match at all — record as unknown discovery
        recordScanDiscovery(ocrText, museumId, "none").catch(() => {});
        isDiscovery = true;
      }
    }

    // ── Deduplicate ──
    const uniqueMatches = new Map<string, ScanMatch>();
    for (const match of allMatches) {
      const key = `${match.type}-${match.title.toLowerCase().trim()}`;
      const existing = uniqueMatches.get(key);
      if (!existing || match.confidence > existing.confidence) {
        uniqueMatches.set(key, match);
      }
    }

    // Mark matches that are on the tour
    const tourStopTitles = new Set<string>();
    if (visitPlanId) {
      for (const m of allMatches) {
        if (m.type === "stop") tourStopTitles.add(m.title.toLowerCase());
      }
      for (const m of uniqueMatches.values()) {
        if (tourStopTitles.has(m.title.toLowerCase())) {
          m.isOnTour = true;
        }
      }
    }

    const topMatches = Array.from(uniqueMatches.values())
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 5);

    // ── Build serendipity offer for best off-tour match ──
    const bestOffTourMatch = topMatches.find((m) => !m.isOnTour);
    const serendipityOffer = bestOffTourMatch
      ? buildSerendipityOffer(bestOffTourMatch)
      : undefined;

    commitRateLimitTicket(rateLimitTicket);

    return NextResponse.json({
      success: true,
      ocrText,
      visionDescription: visionResult?.description,
      matches: topMatches,
      serendipityOffer,
      isDiscovery,
    });
  } catch (error) {
    console.error("Scan error:", error);
    return handleDbError(error, "process scan");
  }
}
