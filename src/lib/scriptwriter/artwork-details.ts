/**
 * Artwork Detail Extraction — Grounding narration in REAL visual details.
 * Split from tour-scriptwriter.ts lines 2644-3011.
 *
 * GROUNDING CONTRACT: Every stop script MUST cite at least one concrete
 * object attribute from source data (material, visual detail, artist,
 * period, culture, date). Scripts that pass zero attribute checks are
 * ungrounded and must be rejected at the stop level.
 */

import type { ExhibitData } from "../two-stage-tour";

/**
 * Patterns that identify sentences containing visual detail language.
 * Used by extractVisualDetails to score candidate sentences.
 */
export const VISUAL_DETAIL_PATTERNS: RegExp[] = [
  /\b(color|colour|hue|tone|shade|tint|pigment)\b/i,
  /\b(red|blue|green|gold|silver|white|black|ochre|crimson|azure|ultramarine|vermillion|amber|ivory|cobalt|emerald|scarlet|indigo|sienna|umber)\b/i,
  /\b(brushstroke|impasto|glaze|patina|craquelure|sfumato|chiaroscuro|crosshatch|stippl)/i,
  /\b(composition|foreground|background|upper|lower|left|right|center|corner|edge|diagonal|horizon)\b/i,
  /\b(texture|surface|smooth|rough|polished|matte|glossy|translucent|opaque)\b/i,
  /\b(marble|bronze|canvas|wood|stone|clay|silk|wool|ink|paper|gold\s+leaf|terracotta|porcelain|ivory|lacquer)\b/i,
  /\b(carved|engraved|woven|cast|molded|forged|etched|hammered|gilded|painted|drawn|printed)\b/i,
  /\b(figure|portrait|landscape|still\s+life|nude|bust|torso|face|hands|eyes|gesture)\b/i,
  /\b(crack|chip|wear|restoration|damage|repair|fading|discoloration)\b/i,
  /\b(frame|pedestal|base|mount|vitrine|case)\b/i,
];

export function extractVisualDetails(exhibit: ExhibitData): string[] {
  const candidates: string[] = [];
  const texts = [exhibit.visualDetails, exhibit.description, exhibit.shortDescription]
    .filter(Boolean) as string[];

  for (const text of texts) {
    // Split into sentences
    const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.length > 15);
    for (const sentence of sentences) {
      // Score: how many visual detail patterns match?
      let score = 0;
      for (const pattern of VISUAL_DETAIL_PATTERNS) {
        if (pattern.test(sentence)) score++;
      }
      if (score >= 1) {
        candidates.push(sentence.trim().replace(/\.$/, ""));
      }
    }
  }

  // Deduplicate by checking substring overlap
  const unique: string[] = [];
  for (const c of candidates) {
    const isDuplicate = unique.some(
      (u) => u.toLowerCase().includes(c.toLowerCase().slice(0, 30)) ||
             c.toLowerCase().includes(u.toLowerCase().slice(0, 30))
    );
    if (!isDuplicate) unique.push(c);
  }

  // Return up to 3 best candidates
  return unique.slice(0, 3);
}

/**
 * Medium-to-human-story mapping.
 *
 * Each medium has a human narrative angle that makes the material
 * feel alive. These are NOT encyclopedia facts — they're stories
 * about the EXPERIENCE of creating with this material.
 */
const MEDIUM_STORIES: Record<string, string[]> = {
  // Painting mediums
  "oil on canvas": [
    "Oil dries slowly — which means the artist could change their mind. If you look closely, there are often earlier versions hiding underneath. X-rays of paintings like this reveal second thoughts, abandoned faces, shifted compositions.",
    "Oil on canvas was a practical choice — canvas rolls up for transport, oil allows corrections. What we read as passion was often deliberate problem-solving by a trained professional.",
  ],
  "oil on panel": [
    "Painted on wood, not canvas — the surface is harder and smoother, which gives the paint a different luminosity. Panel was the standard support before canvas became common in the sixteenth century.",
  ],
  "watercolor": [
    "Watercolor is transparent — unlike oil, you can't paint over mistakes. The white of the paper shows through every layer, which means the artist had to plan the lightest areas from the start.",
  ],
  "tempera": [
    "Tempera is made with egg yolk mixed with pigment. It dries quickly — within minutes — so the artist built up the image in thin, deliberate layers rather than blending on the surface.",
  ],
  "fresco": [
    "In true fresco (buon fresco), pigment is applied to wet plaster — the artist had to work in sections, completing each area before the plaster set, typically within a few hours. The pigment bonds chemically with the wall, which is why frescoes can last centuries.",
  ],
  "acrylic": [
    "Acrylic dries fast — within minutes. That speed changes the workflow: less blending on the surface, more working in rapid layers. Some artists loved that urgency; others hated it.",
  ],
  // Sculpture mediums
  "marble": [
    "Marble is a metamorphic rock — limestone transformed by heat and pressure. Carving it is subtractive: every cut removes material that can't easily be replaced. The sculptor worked toward a form that was already, in a sense, inside the block.",
    "The veins you see in the marble are mineral impurities — iron, clay, sand — trapped when the original limestone was transformed by heat and pressure. Each block has a unique pattern, and sculptors often selected blocks specifically for how those veins would interact with the finished form.",
  ],
  "bronze": [
    "Bronze is a metal that lasts almost forever — fire, water, burial, centuries of neglect, it survives. That's why it was chosen. Whoever paid for this wanted it to outlast them.",
    "Making a bronze sculpture is complicated — you start with a model in wax, then build a mold around it, melt the wax out, and pour in hot liquid metal. What looks like one solid piece probably took months to assemble.",
  ],
  "limestone": [
    "Limestone is soft enough to carve with hand tools. You can almost imagine the sculptor's fingers guiding the chisel, feeling the stone give way.",
  ],
  "wood": [
    "Wood grain has a will of its own. The carver had to follow the natural curves of the material, working WITH the tree rather than against it.",
  ],
  "terracotta": [
    "Terracotta — literally 'baked earth.' Someone shaped this from wet clay, let it dry, then fired it in a kiln hoping it wouldn't crack. It survived.",
  ],
  // Print mediums
  "woodblock": [
    "Every line you see was carved in reverse into a wooden block. The artist had to think backwards — what they cut away became the white space.",
  ],
  "etching": [
    "The artist covered a metal plate in wax, then drew through the wax with a needle. Acid bit into the exposed metal — the longer the acid bath, the deeper the line, the darker the print. The artist controlled tone through chemistry and timing.",
  ],
  "lithograph": [
    "Lithography works because oil and water don't mix. The artist drew with a greasy crayon on stone, then wet it — ink sticks only where the drawing is.",
  ],
  // Photography
  "photograph": [
    "A photograph freezes one fraction of a second. Everything you see — the light, the shadow, the expression — existed for just that instant.",
  ],
  "gelatin silver print": [
    "This print was made in a darkroom under dim amber safelight. The photographer exposed light-sensitive paper through a negative, then watched the image slowly appear in a chemical developer bath — a process that still feels like alchemy.",
  ],
  // Textiles
  "silk": [
    "Silk thread starts as a single continuous filament unwound from a silkworm cocoon — sometimes hundreds of meters long. Multiple filaments are twisted together to make usable yarn. The entire process, from cocoon to cloth, is slow and labor-intensive.",
  ],
  "tapestry": [
    "A tapestry this size could take a team of weavers months or years to complete. In high-warp weaving, the weavers worked from behind the tapestry, building the image in reverse — checking their progress with a mirror. The skill required to maintain color and design consistency over that time span is remarkable.",
  ],
  // Ceramics
  "porcelain": [
    "Porcelain requires firing at roughly 1,300°C — hot enough to melt aluminum or copper. Achieving that temperature consistently, and getting the clay this thin without warping, was a technical challenge that took centuries to master.",
    "The origins of true porcelain in China are debated — proto-porcelain dates to the Han dynasty, but the high-fired porcelain we recognize today is often attributed to the Tang or Song periods. Either way, it was well over a thousand years before European potters at Meissen produced a comparable material in 1708.",
  ],
  "stoneware": [
    "Stoneware is tough — fired at extreme heat until it's nearly waterproof. There's an honesty to it. This was made to be used, not just admired.",
  ],
  "celadon": [
    "Celadon gets its color from iron oxide in the glaze, reduced in a low-oxygen kiln. Korean and Chinese potters spent generations perfecting the exact shade — the color was meant to evoke jade, which carried deep cosmological significance.",
  ],
  // ── Non-European making traditions ──────────────────────────────────────
  // These are not separate from 'art' — they ARE art. The distinction
  // between 'craft' and 'art' is a European Enlightenment invention.
  "batik": [
    "Batik is a wax-resist dyeing technique practiced across Java, West Africa, and South Asia. Each layer of wax and dye requires precise temperature control and timing. The patterns often encode social status, spiritual protection, or community identity.",
  ],
  "kente": [
    "Kente cloth is woven on narrow strip looms by Asante and Ewe weavers in present-day Ghana. Each pattern has a name and meaning — some are reserved for royalty, some mark life events. This isn't decoration. It's a language.",
  ],
  "lacquer": [
    "Lacquerwork requires extraordinary patience. Each layer must dry and harden before the next is applied — a single piece can take months or even years. The raw sap from the lacquer tree (urushi) causes severe skin irritation in most people, so working with it required careful handling. Once cured, the surface becomes remarkably durable.",
  ],
  "jade": [
    "Jade cannot be carved in the usual sense — it's too hard. It has to be ground and polished, slowly, over weeks or months. In Mesoamerican and Chinese traditions, jade carried spiritual significance that exceeded gold. The labor invested reflects that value.",
  ],
  "tapa": [
    "Tapa cloth is made from beaten bark — usually mulberry or breadfruit. The process of soaking, beating, and drying is communal work, often done by women. The cloth carried social and ceremonial meaning that European collectors rarely understood or recorded.",
  ],
  "beadwork": [
    "Each bead was placed individually. The patterns are not random — they encode identity, status, prayer, or narrative. Among many Plains and Woodland peoples, beadwork is a form of visual language as complex as any written text.",
  ],
  "quillwork": [
    "Before European glass beads arrived, porcupine quills were the primary decorative material across much of North America. Quillwork required softening each quill in the mouth, dyeing it with plant pigments, and stitching it onto hide. The knowledge was often held by specific societies within a community.",
  ],
  "lost-wax": [
    "The lost-wax casting technique has been independently developed across cultures — in Benin, in South India, in pre-Columbian Mesoamerica, and in ancient Mediterranean societies. Each tradition refined it differently. What they share is the paradox: to create the final piece, you must destroy the original wax model.",
  ],
  "coil pottery": [
    "Coil-built pottery is made without a wheel — each ring of clay is placed by hand, smoothed, and shaped. The technique has been used for thousands of years across the Americas, Africa, and East Asia. The absence of a wheel is not a limitation — it's a different kind of control.",
  ],
  "bark cloth": [
    "Bark cloth is made by stripping and beating the inner bark of certain trees until it becomes soft and flexible. Across Oceania and East Africa, it served as clothing, currency, and ceremonial material. The making process itself was often ceremonial.",
  ],
  "adire": [
    "Adire is a Yoruba textile tradition from present-day Nigeria, using indigo resist-dyeing techniques. The patterns — starch-resist, tied, or stitched — carry names, proverbs, and social commentary. Each cloth is a statement.",
  ],
  "bronze casting": [
    "The bronze casters of Benin produced work of remarkable technical quality using the lost-wax technique — thin-walled, finely detailed castings that astonished Europeans when they encountered them during the 1897 punitive expedition. The British then looted thousands of pieces. The quality of the casting rivaled the best European foundry work of the period.",
  ],
};

/**
 * Generate a medium-based human story phrase for a stop.
 *
 * Uses the exhibit's medium field (e.g. "Oil on canvas, 73.7 × 92.1 cm")
 * to find a matching human-interest story about the material/technique.
 * Returns undefined if the medium isn't recognized.
 */
export function generateMediumStory(exhibit: ExhibitData): string | undefined {
  if (!exhibit.medium) return undefined;

  const mediumLower = exhibit.medium.toLowerCase();

  // Try exact match first, then fuzzy
  for (const [key, stories] of Object.entries(MEDIUM_STORIES)) {
    if (mediumLower.includes(key)) {
      return stories[Math.floor(Math.random() * stories.length)];
    }
  }

  // Broader fallback patterns
  if (/\b(oil)\b/i.test(mediumLower)) {
    return MEDIUM_STORIES["oil on canvas"]![0];
  }
  if (/\b(stone|granite|basalt|obsidian)\b/i.test(mediumLower)) {
    return "This was carved from stone — each strike irreversible. Stone carving traditions developed independently across many cultures, each with their own relationship to the material and their own understanding of what they were bringing into being.";
  }
  if (/\b(gold|silver|precious metal)\b/i.test(mediumLower)) {
    return "Precious metal, shaped by hand. Someone melted, hammered, and polished this until it shone. The material itself was worth a fortune — which made every mistake terrifying.";
  }
  if (/\b(paper|ink)\b/i.test(mediumLower)) {
    return "Ink on paper — so simple, so permanent. Each line was a commitment. There's no undo button with a brush.";
  }
  if (/\b(glass)\b/i.test(mediumLower)) {
    return "Glass is shaped at roughly 1,000°C — hot enough that it flows like honey. The artist had a narrow window to shape it before it cooled and stiffened. Speed and precision had to work together.";
  }

  return undefined;
}

/**
 * Build a dimension-based observation.
 * Makes the visitor aware of the artwork's physical scale.
 */
export function buildDimensionObservation(exhibit: ExhibitData): string | undefined {
  if (!exhibit.dimensions) return undefined;

  // Parse dimensions like "73.7 × 92.1 cm" or "48 x 36 in"
  const dimMatch = exhibit.dimensions.match(
    /(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)\s*(cm|in|mm|m|ft)/i
  );
  if (!dimMatch) return undefined;

  const w = parseFloat(dimMatch[1]);
  const h = parseFloat(dimMatch[2]);
  const unit = dimMatch[3].toLowerCase();

  // Convert to cm for comparison
  const toCm = (val: number, u: string) => {
    if (u === "in") return val * 2.54;
    if (u === "mm") return val / 10;
    if (u === "m") return val * 100;
    if (u === "ft") return val * 30.48;
    return val;
  };
  const widthCm = toCm(w, unit);
  const heightCm = toCm(h, unit);
  const maxDim = Math.max(widthCm, heightCm);

  if (maxDim > 300) {
    return "This is huge — over ten feet across. That's taller than most ceilings. It was probably made for a church or a palace, not a normal room. Step back so you can take in the whole thing.";
  }
  if (maxDim > 150) {
    return "It's bigger than you'd expect from seeing it in a book or on a screen. At this size, you can't take it in with one glance — try scanning from left to right slowly. You'll see things you missed at first.";
  }
  if (maxDim < 25) {
    return "It's small — you could hold it in two hands. That size was intentional. It was made for one person to look at closely, probably in a private room. Step in close — you're seeing it the way it was meant to be seen.";
  }
  if (maxDim < 50) {
    return "It's a small piece — about the size of a laptop screen. That means it was made for close-up viewing, probably in someone's home. Lean in.";
  }

  return undefined;
}

/**
 * Check whether a narration script references specific artwork metadata.
 *
 * Used by the quality gate to reject stops with generic narration
 * that doesn't mention any detail from the actual artwork data.
 *
 * Returns true if the script references at least one of:
 *   - A word from the description/visualDetails (excluding common stopwords)
 *   - The medium or material
 *   - A specific color, technique, or compositional element
 *   - The artist's name
 *   - A date or period reference
 */
export function scriptReferencesArtworkMetadata(
  script: string,
  exhibit: ExhibitData,
): boolean {
  if (!script) return false;
  const scriptLower = script.toLowerCase();

  // 1) Check artist name
  if (exhibit.artist) {
    const artistWords = exhibit.artist.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    if (artistWords.some((w) => scriptLower.includes(w))) return true;
  }

  // 2) Check medium keywords
  if (exhibit.medium) {
    const mediumWords = exhibit.medium.toLowerCase()
      .replace(/[,;()]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3 && !STOPWORDS.has(w));
    if (mediumWords.some((w) => scriptLower.includes(w))) return true;
  }

  // 3) Check for specific visual/descriptive terms from the exhibit data
  const descriptionTexts = [exhibit.description, exhibit.visualDetails, exhibit.shortDescription]
    .filter(Boolean) as string[];

  for (const text of descriptionTexts) {
    // Extract "meaningful" words (not stopwords, not short)
    const meaningful = text.toLowerCase()
      .replace(/[.,;:!?()"']/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 4 && !STOPWORDS.has(w));

    // If at least 2 meaningful words from the description appear in the script
    let matchCount = 0;
    for (const word of meaningful) {
      if (scriptLower.includes(word)) matchCount++;
      if (matchCount >= 2) return true;
    }
  }

  // 4) Check date/period references
  if (exhibit.date) {
    // Extract year numbers like "1889" or century references like "15th"
    const yearMatch = exhibit.date.match(/\d{4}/);
    if (yearMatch && scriptLower.includes(yearMatch[0])) return true;

    const centuryMatch = exhibit.date.match(/(\d+)(st|nd|rd|th)\s*century/i);
    if (centuryMatch && scriptLower.includes(centuryMatch[0].toLowerCase())) return true;
  }

  // 5) Check culture/period
  if (exhibit.culture) {
    const cultureWords = exhibit.culture.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    if (cultureWords.some((w) => scriptLower.includes(w))) return true;
  }

  return false;
}

// =============================================================================
// STOP-LEVEL GROUNDING CHECK — detailed per-attribute results
// =============================================================================

/**
 * The specific attribute categories that can ground a narration script.
 */
export type GroundingAttribute =
  | "artist"
  | "medium"
  | "visual_detail"
  | "date"
  | "culture"
  | "description";

/**
 * Detailed result of checking whether a script is grounded in source data.
 * Unlike the boolean `scriptReferencesArtworkMetadata`, this returns
 * WHICH attributes matched and which were available but not cited.
 */
export interface GroundingResult {
  grounded: boolean;
  matchedAttributes: GroundingAttribute[];
  availableAttributes: GroundingAttribute[];
  missingAttributes: GroundingAttribute[];
  /** Human-readable summary for diagnostics / quality gate messages */
  summary: string;
}

/**
 * Check which concrete object attributes a script cites from source data.
 *
 * GROUNDING CONTRACT: A script is considered grounded if it references
 * at least one concrete attribute. This is the stop-level enforcement
 * function — called by the scriptwriter after composition AND by the
 * quality gate as a second check.
 */
export function checkStopGrounding(
  script: string,
  exhibit: ExhibitData,
): GroundingResult {
  const matched: GroundingAttribute[] = [];
  const available: GroundingAttribute[] = [];

  if (!script) {
    return {
      grounded: false,
      matchedAttributes: [],
      availableAttributes: [],
      missingAttributes: [],
      summary: "No script provided",
    };
  }

  const scriptLower = script.toLowerCase();

  // ── Artist ──────────────────────────────────────────────────────────
  if (exhibit.artist) {
    available.push("artist");
    const artistWords = exhibit.artist.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    if (artistWords.some(w => scriptLower.includes(w))) {
      matched.push("artist");
    }
  }

  // ── Medium / Material ───────────────────────────────────────────────
  if (exhibit.medium) {
    available.push("medium");
    const mediumWords = exhibit.medium.toLowerCase()
      .replace(/[,;()]/g, " ")
      .split(/\s+/)
      .filter(w => w.length > 3 && !STOPWORDS.has(w));
    if (mediumWords.some(w => scriptLower.includes(w))) {
      matched.push("medium");
    }
  }

  // ── Visual detail / Description ─────────────────────────────────────
  const descTexts = [exhibit.description, exhibit.visualDetails, exhibit.shortDescription]
    .filter(Boolean) as string[];
  if (descTexts.length > 0) {
    available.push("visual_detail");
    for (const text of descTexts) {
      const meaningful = text.toLowerCase()
        .replace(/[.,;:!?()"']/g, " ")
        .split(/\s+/)
        .filter(w => w.length > 4 && !STOPWORDS.has(w));
      let matchCount = 0;
      for (const word of meaningful) {
        if (scriptLower.includes(word)) matchCount++;
        if (matchCount >= 2) {
          matched.push("visual_detail");
          break;
        }
      }
      if (matched.includes("visual_detail")) break;
    }
  }

  // ── Description (broader — full description keywords) ───────────────
  if (exhibit.description && !matched.includes("visual_detail")) {
    available.push("description");
    const descWords = exhibit.description.toLowerCase()
      .replace(/[.,;:!?()"']/g, " ")
      .split(/\s+/)
      .filter(w => w.length > 5 && !STOPWORDS.has(w));
    let matchCount = 0;
    for (const word of descWords) {
      if (scriptLower.includes(word)) matchCount++;
      if (matchCount >= 3) {
        matched.push("description");
        break;
      }
    }
  }

  // ── Date / Period ───────────────────────────────────────────────────
  if (exhibit.date) {
    available.push("date");
    const yearMatch = exhibit.date.match(/\d{4}/);
    if (yearMatch && scriptLower.includes(yearMatch[0])) {
      matched.push("date");
    } else {
      const centuryMatch = exhibit.date.match(/(\d+)(st|nd|rd|th)\s*century/i);
      if (centuryMatch && scriptLower.includes(centuryMatch[0].toLowerCase())) {
        matched.push("date");
      }
    }
  }

  // ── Culture ─────────────────────────────────────────────────────────
  if (exhibit.culture) {
    available.push("culture");
    const cultureWords = exhibit.culture.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    if (cultureWords.some(w => scriptLower.includes(w))) {
      matched.push("culture");
    }
  }

  const uniqueAvailable = [...new Set(available)];
  const uniqueMatched = [...new Set(matched)];
  const missing = uniqueAvailable.filter(a => !uniqueMatched.includes(a));
  const grounded = uniqueMatched.length >= 1;

  const summary = grounded
    ? `Grounded: cites ${uniqueMatched.join(", ")} (${uniqueMatched.length}/${uniqueAvailable.length} available attributes)`
    : `UNGROUNDED: script cites 0/${uniqueAvailable.length} available attributes [${uniqueAvailable.join(", ")}]`;

  return {
    grounded,
    matchedAttributes: uniqueMatched,
    availableAttributes: uniqueAvailable,
    missingAttributes: missing,
    summary,
  };
}

/** Common English stopwords that don't count as artwork-specific references */
const STOPWORDS = new Set([
  "the", "this", "that", "with", "from", "have", "been", "were", "they",
  "their", "which", "about", "would", "could", "should", "these", "those",
  "other", "some", "many", "very", "more", "most", "also", "just", "than",
  "then", "when", "what", "where", "here", "there", "each", "every", "both",
  "such", "into", "over", "after", "before", "between", "under", "through",
  "being", "made", "work", "works", "painting", "sculpture", "piece", "object",
  "museum", "gallery", "artist", "century", "period", "style", "collection",
  "known", "often", "used", "using", "like", "including", "includes",
  "depicted", "shows", "showing", "features", "featuring", "located",
]);

