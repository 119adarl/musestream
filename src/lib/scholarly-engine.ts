/**
 * =============================================================================
 * SCHOLARLY RESEARCH ENGINE — Dissertation-grade tools for researchers
 * =============================================================================
 *
 * Five systems:
 *
 *   1. FORMATTED CITATIONS  — Chicago 17th / MLA 9th, copy-paste ready
 *   2. CATALOG & IIIF LINKS — Direct links to museum catalog entries + manifests
 *   3. CROSS-REFERENCES     — Related works in other museums
 *   4. BIBLIOGRAPHY EXPORT  — Full session bibliography (Chicago, MLA, BibTeX)
 *   5. RESEARCH NOTES       — Persistent annotations per stop, per visitor
 *
 * =============================================================================
 */

import type { VisitPlanStop } from "@/types/tour";

/**
 * Full narration text for a stop. Current plans keep it in
 * narrative.spokenNarration; older persisted plans carried a flat
 * top-level spokenNarration, which is still honoured when present.
 */
function stopNarrationText(stop: VisitPlanStop): string {
  const legacy = (stop as VisitPlanStop & { spokenNarration?: string }).spokenNarration;
  return legacy || stop.narrative?.spokenNarration || "";
}

// =============================================================================
// 1. FORMATTED CITATIONS
// =============================================================================

export type CitationStyle = "chicago" | "mla" | "bibtex";

/** Structured data needed to build a citation */
export interface ArtworkCitationData {
  /** Artist name (e.g., "Johannes Vermeer") */
  artist: string;
  /** Artwork title */
  title: string;
  /** Date or date range (e.g., "c. 1665") */
  date: string;
  /** Medium (e.g., "Oil on canvas") */
  medium?: string;
  /** Dimensions (e.g., "44.5 × 39 cm") */
  dimensions?: string;
  /** Museum name */
  museum: string;
  /** Museum city */
  city: string;
  /** Accession / object number */
  accessionNumber?: string;
  /** URL to museum catalog entry */
  catalogUrl?: string;
  /** Date accessed (ISO string) */
  accessedDate: string;
}

/**
 * Generate Chicago Manual of Style 17th ed. citation for an artwork.
 *
 * Format:
 *   Artist Last, First. Title. Date. Medium. Museum, City. Accession no. URL.
 */
export function formatChicagoCitation(data: ArtworkCitationData): string {
  const parts: string[] = [];

  // Artist (Last, First)
  const artistParts = data.artist.split(" ");
  if (artistParts.length >= 2 && data.artist !== "Unknown" && data.artist !== "Various") {
    const last = artistParts[artistParts.length - 1];
    const first = artistParts.slice(0, -1).join(" ");
    parts.push(`${last}, ${first}.`);
  } else {
    parts.push(`${data.artist}.`);
  }

  // Title (italicized in text — we use markdown *)
  parts.push(`*${data.title}*.`);

  // Date
  if (data.date) parts.push(`${data.date}.`);

  // Medium
  if (data.medium) parts.push(`${data.medium}.`);

  // Museum, City
  parts.push(`${data.museum}, ${data.city}.`);

  // Accession number
  if (data.accessionNumber) parts.push(`Accession no. ${data.accessionNumber}.`);

  // URL + accessed date
  if (data.catalogUrl) {
    const accessedFormatted = formatAccessedDate(data.accessedDate, "chicago");
    parts.push(`${data.catalogUrl}. Accessed ${accessedFormatted}.`);
  }

  return parts.join(" ");
}

/**
 * Generate MLA 9th ed. citation for an artwork.
 *
 * Format:
 *   Artist Last, First. Title. Date, Medium. Museum, City. URL. Accessed date.
 */
export function formatMLACitation(data: ArtworkCitationData): string {
  const parts: string[] = [];

  // Artist
  const artistParts = data.artist.split(" ");
  if (artistParts.length >= 2 && data.artist !== "Unknown" && data.artist !== "Various") {
    const last = artistParts[artistParts.length - 1];
    const first = artistParts.slice(0, -1).join(" ");
    parts.push(`${last}, ${first}.`);
  } else {
    parts.push(`${data.artist}.`);
  }

  // Title (italicized)
  parts.push(`*${data.title}*.`);

  // Date, Medium
  const dateMedium = [data.date, data.medium].filter(Boolean).join(", ");
  if (dateMedium) parts.push(`${dateMedium}.`);

  // Museum, City
  parts.push(`${data.museum}, ${data.city}.`);

  // URL
  if (data.catalogUrl) parts.push(`${data.catalogUrl}.`);

  // Accessed date
  const accessedFormatted = formatAccessedDate(data.accessedDate, "mla");
  parts.push(`Accessed ${accessedFormatted}.`);

  return parts.join(" ");
}

/**
 * Generate BibTeX entry for an artwork.
 */
export function formatBibTeXCitation(data: ArtworkCitationData): string {
  const key = generateBibTeXKey(data);
  const lines: string[] = [];
  lines.push(`@misc{${key},`);
  lines.push(`  author = {${data.artist}},`);
  lines.push(`  title = {${data.title}},`);
  if (data.date) lines.push(`  year = {${extractYear(data.date)}},`);
  if (data.medium) lines.push(`  note = {${data.medium}},`);
  lines.push(`  howpublished = {${data.museum}, ${data.city}},`);
  if (data.accessionNumber) lines.push(`  number = {${data.accessionNumber}},`);
  if (data.catalogUrl) lines.push(`  url = {${data.catalogUrl}},`);
  lines.push(`  urldate = {${data.accessedDate.slice(0, 10)}},`);
  lines.push(`}`);
  return lines.join("\n");
}

/**
 * Format a citation in the requested style.
 */
export function formatCitation(data: ArtworkCitationData, style: CitationStyle): string {
  switch (style) {
    case "chicago": return formatChicagoCitation(data);
    case "mla": return formatMLACitation(data);
    case "bibtex": return formatBibTeXCitation(data);
  }
}

function formatAccessedDate(isoDate: string, style: "chicago" | "mla"): string {
  const d = new Date(isoDate);
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  if (style === "chicago") {
    // Chicago: "Month Day, Year"
    return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }
  // MLA: "Day Month Year" (month abbreviated to 3 letters for months > 4 chars)
  const monthStr = months[d.getMonth()].length > 4
    ? months[d.getMonth()].slice(0, 3) + "."
    : months[d.getMonth()];
  return `${d.getDate()} ${monthStr} ${d.getFullYear()}`;
}

function generateBibTeXKey(data: ArtworkCitationData): string {
  const author = data.artist.split(" ").pop()?.toLowerCase() || "unknown";
  const year = extractYear(data.date);
  const titleWord = data.title.split(" ")[0]?.toLowerCase().replace(/[^a-z]/g, "") || "untitled";
  return `${author}${year}${titleWord}`;
}

function extractYear(dateStr: string): string {
  const match = dateStr.match(/\d{4}/);
  return match ? match[0] : "n.d.";
}

// =============================================================================
// 2. CATALOG & IIIF LINKS
// =============================================================================

/** Known museum catalog URL patterns */
export interface CatalogEntry {
  /** Direct link to the catalog record */
  catalogUrl: string;
  /** IIIF manifest URL if available */
  iiifManifestUrl?: string;
  /** IIIF image viewer URL */
  iiifViewerUrl?: string;
  /** Museum API endpoint for this object */
  apiUrl?: string;
  /** Museum collection page */
  collectionUrl?: string;
}

/**
 * Museum catalog URL builders.
 *
 * Given a museum ID and an accession number or title,
 * these construct direct links to the museum's online catalog.
 */
const CATALOG_BUILDERS: Record<string, (accession: string, title: string) => CatalogEntry> = {
  met: (accession, title) => {
    const objectId = accession.replace(/\./g, "-");
    return {
      catalogUrl: `https://www.metmuseum.org/art/collection/search/${encodeURIComponent(accession)}`,
      iiifManifestUrl: accession
        ? `https://collectionapi.metmuseum.org/public/collection/v1/objects/${accession}`
        : undefined,
      apiUrl: `https://collectionapi.metmuseum.org/public/collection/v1/objects/${accession}`,
      collectionUrl: `https://www.metmuseum.org/art/collection/search?q=${encodeURIComponent(title)}`,
    };
  },
  aic: (accession, title) => ({
    catalogUrl: `https://www.artic.edu/artworks/${encodeURIComponent(accession)}`,
    iiifManifestUrl: accession
      ? `https://api.artic.edu/api/v1/artworks/${accession}?fields=id,title,image_id`
      : undefined,
    iiifViewerUrl: accession
      ? `https://www.artic.edu/artworks/${accession}`
      : undefined,
    apiUrl: `https://api.artic.edu/api/v1/artworks/search?q=${encodeURIComponent(title)}`,
    collectionUrl: `https://www.artic.edu/collection?q=${encodeURIComponent(title)}`,
  }),
  rijksmuseum: (accession, title) => ({
    catalogUrl: `https://www.rijksmuseum.nl/en/collection/${encodeURIComponent(accession || title.replace(/\s+/g, "-").toLowerCase())}`,
    iiifManifestUrl: accession
      ? `https://www.rijksmuseum.nl/api/en/collection/${accession}?format=json`
      : undefined,
    iiifViewerUrl: accession
      ? `https://www.rijksmuseum.nl/en/collection/${accession}`
      : undefined,
    apiUrl: `https://www.rijksmuseum.nl/api/en/collection?q=${encodeURIComponent(title)}&format=json`,
    collectionUrl: `https://www.rijksmuseum.nl/en/search?q=${encodeURIComponent(title)}`,
  }),
  smithsonian: (accession, title) => ({
    catalogUrl: `https://www.si.edu/search/collection-images?edan_q=${encodeURIComponent(title)}`,
    apiUrl: `https://api.si.edu/openaccess/api/v1.0/search?q=${encodeURIComponent(title)}`,
    collectionUrl: `https://www.si.edu/search/collection-images?edan_q=${encodeURIComponent(title)}`,
  }),
};

/**
 * Build catalog entry for a given museum and artwork.
 */
export function buildCatalogEntry(
  museumId: string,
  accessionNumber: string,
  title: string,
): CatalogEntry | null {
  const builder = CATALOG_BUILDERS[museumId];
  if (!builder) return null;
  return builder(accessionNumber, title);
}

/**
 * Get a list of supported museums with their catalog features.
 */
export function getSupportedCatalogs(): Array<{
  museumId: string;
  name: string;
  hasCatalog: boolean;
  hasIIIF: boolean;
  hasAPI: boolean;
}> {
  return [
    { museumId: "met", name: "The Metropolitan Museum of Art", hasCatalog: true, hasIIIF: true, hasAPI: true },
    { museumId: "aic", name: "Art Institute of Chicago", hasCatalog: true, hasIIIF: true, hasAPI: true },
    { museumId: "rijksmuseum", name: "Rijksmuseum", hasCatalog: true, hasIIIF: true, hasAPI: true },
    { museumId: "smithsonian", name: "Smithsonian Institution", hasCatalog: true, hasIIIF: false, hasAPI: true },
  ];
}

// =============================================================================
// 3. CROSS-REFERENCES — Related works in other museums
// =============================================================================

/** A cross-reference to a related work */
export interface CrossReference {
  /** The artwork this references */
  title: string;
  /** Artist */
  artist: string;
  /** Date */
  date: string;
  /** Museum where it resides */
  museum: string;
  /** City */
  city: string;
  /** Relationship type */
  relationship: CrossRefRelationship;
  /** Brief explanation of the connection */
  explanation: string;
  /** Catalog URL if known */
  catalogUrl?: string;
  /** Accession number if known */
  accessionNumber?: string;
}

export type CrossRefRelationship =
  | "similar_composition"
  | "same_artist"
  | "same_period"
  | "same_subject"
  | "influenced_by"
  | "responded_to"
  | "companion_piece"
  | "same_series"
  | "rival_work"
  | "contemporary_parallel";

const RELATIONSHIP_LABELS: Record<CrossRefRelationship, Record<string, string>> = {
  similar_composition: { en: "Similar composition", es: "Composición similar", he: "קומפוזיציה דומה" },
  same_artist: { en: "Same artist", es: "Mismo artista", he: "אותו אמן" },
  same_period: { en: "Same period", es: "Mismo período", he: "אותה תקופה" },
  same_subject: { en: "Same subject", es: "Mismo tema", he: "אותו נושא" },
  influenced_by: { en: "Influenced by", es: "Influenciado por", he: "הושפע מ" },
  responded_to: { en: "Responded to", es: "En respuesta a", he: "בתגובה ל" },
  companion_piece: { en: "Companion piece", es: "Obra complementaria", he: "יצירה משלימה" },
  same_series: { en: "Same series", es: "Misma serie", he: "אותה סדרה" },
  rival_work: { en: "Rival work", es: "Obra rival", he: "יצירה מתחרה" },
  contemporary_parallel: { en: "Contemporary parallel", es: "Paralelo contemporáneo", he: "מקבילה בת-זמנה" },
};

export function getRelationshipLabel(rel: CrossRefRelationship, language: string = "en"): string {
  return RELATIONSHIP_LABELS[rel]?.[language] || RELATIONSHIP_LABELS[rel]?.en || rel;
}

/**
 * Known cross-reference database.
 *
 * In production this would be a proper database with vector similarity search.
 * For MVP, we maintain a curated set of well-known art-historical connections.
 */
const CROSS_REF_DB: Array<{
  /** Trigger: keyword patterns from the stop title/artist/description */
  triggers: string[];
  /** The cross-reference */
  ref: CrossReference;
}> = [
  // Vermeer connections
  {
    triggers: ["vermeer", "girl with a pearl earring", "milkmaid"],
    ref: {
      title: "Girl with a Pearl Earring",
      artist: "Johannes Vermeer",
      date: "c. 1665",
      museum: "Mauritshuis",
      city: "The Hague",
      relationship: "same_artist",
      explanation: "Vermeer's most famous work — compare the luminous treatment of light on skin and the intimate scale.",
      catalogUrl: "https://www.mauritshuis.nl/en/our-collection/artworks/670-girl-with-a-pearl-earring/",
      accessionNumber: "670",
    },
  },
  {
    triggers: ["vermeer", "woman reading", "letter"],
    ref: {
      title: "Woman Reading a Letter",
      artist: "Johannes Vermeer",
      date: "c. 1663",
      museum: "Rijksmuseum",
      city: "Amsterdam",
      relationship: "similar_composition",
      explanation: "Compare Vermeer's use of side-lighting and the intimate domestic setting. Both works explore privacy and interiority.",
      catalogUrl: "https://www.rijksmuseum.nl/en/collection/SK-C-251",
      accessionNumber: "SK-C-251",
    },
  },
  // Rembrandt connections
  {
    triggers: ["rembrandt", "night watch", "militia"],
    ref: {
      title: "The Night Watch",
      artist: "Rembrandt van Rijn",
      date: "1642",
      museum: "Rijksmuseum",
      city: "Amsterdam",
      relationship: "same_artist",
      explanation: "Rembrandt's most ambitious group portrait — revolutionary in its use of movement and dramatic lighting.",
      catalogUrl: "https://www.rijksmuseum.nl/en/collection/SK-C-5",
      accessionNumber: "SK-C-5",
    },
  },
  {
    triggers: ["rembrandt", "self-portrait", "self portrait"],
    ref: {
      title: "Self-Portrait with Two Circles",
      artist: "Rembrandt van Rijn",
      date: "c. 1665–1669",
      museum: "Kenwood House",
      city: "London",
      relationship: "same_artist",
      explanation: "One of Rembrandt's final self-portraits. Compare the unflinching honesty with earlier self-portrayals.",
      catalogUrl: "https://www.english-heritage.org.uk/visit/places/kenwood/kenwood-the-collection/rembrandt-self-portrait/",
    },
  },
  // Monet connections
  {
    triggers: ["monet", "water lilies", "nympheas"],
    ref: {
      title: "Nymphéas (Water Lilies)",
      artist: "Claude Monet",
      date: "1914–1926",
      museum: "Musée de l'Orangerie",
      city: "Paris",
      relationship: "same_series",
      explanation: "The monumental oval rooms at the Orangerie house Monet's largest water lily murals — an immersive experience he designed as 'an asylum of peaceful meditation.'",
      catalogUrl: "https://www.musee-orangerie.fr/en/collection/nympheas",
    },
  },
  // Seurat / Pointillism
  {
    triggers: ["seurat", "grande jatte", "pointillism", "sunday"],
    ref: {
      title: "Bathers at Asnières",
      artist: "Georges Seurat",
      date: "1884",
      museum: "National Gallery",
      city: "London",
      relationship: "companion_piece",
      explanation: "Painted just before La Grande Jatte, this shows workers resting across the river from the bourgeois parkgoers — the two works were conceived as a pair.",
      catalogUrl: "https://www.nationalgallery.org.uk/paintings/georges-seurat-bathers-at-asnieres",
      accessionNumber: "NG3908",
    },
  },
  // Van Gogh connections
  {
    triggers: ["van gogh", "starry night", "self-portrait"],
    ref: {
      title: "Sunflowers",
      artist: "Vincent van Gogh",
      date: "1888",
      museum: "National Gallery",
      city: "London",
      relationship: "same_artist",
      explanation: "Van Gogh painted multiple versions of sunflowers to decorate Gauguin's room in Arles — they represent hope and friendship.",
      catalogUrl: "https://www.nationalgallery.org.uk/paintings/vincent-van-gogh-sunflowers",
      accessionNumber: "NG3863",
    },
  },
  // American Gothic
  {
    triggers: ["american gothic", "grant wood"],
    ref: {
      title: "Christina's World",
      artist: "Andrew Wyeth",
      date: "1948",
      museum: "Museum of Modern Art",
      city: "New York",
      relationship: "contemporary_parallel",
      explanation: "Both paintings define an American visual identity through a single, iconic rural scene. Compare Wood's rigidity with Wyeth's vulnerability.",
      catalogUrl: "https://www.moma.org/collection/works/78455",
    },
  },
  // Nighthawks
  {
    triggers: ["nighthawks", "hopper", "diner"],
    ref: {
      title: "Automat",
      artist: "Edward Hopper",
      date: "1927",
      museum: "Des Moines Art Center",
      city: "Des Moines",
      relationship: "same_artist",
      explanation: "Another Hopper study of urban isolation — a solitary woman in a brightly lit automat. Compare the empty geometry of both compositions.",
    },
  },
  // Egyptian art connections
  {
    triggers: ["temple of dendur", "egyptian", "pharaoh", "sphinx"],
    ref: {
      title: "Rosetta Stone",
      artist: "Unknown",
      date: "196 BCE",
      museum: "British Museum",
      city: "London",
      relationship: "same_period",
      explanation: "Both objects reveal how Egypt's rulers communicated power through monumental inscriptions. The Rosetta Stone unlocked the reading of hieroglyphics.",
      catalogUrl: "https://www.britishmuseum.org/collection/object/Y_EA24",
      accessionNumber: "EA24",
    },
  },
];

/**
 * Find cross-references for a given stop.
 *
 * Matches trigger keywords against the stop's title, artist,
 * section hint, and narration text.
 */
export function findCrossReferences(
  stop: VisitPlanStop,
  museumId: string,
  maxResults: number = 3,
): CrossReference[] {
  const searchText = [
    stop.title,
    stop.sectionHint,
    stopNarrationText(stop),
    stop.shortSpokenText || "",
    stop.narrative?.humanStory || "",
  ].join(" ").toLowerCase();

  const matches: CrossReference[] = [];

  for (const entry of CROSS_REF_DB) {
    if (matches.length >= maxResults) break;

    const hasMatch = entry.triggers.some(trigger =>
      searchText.includes(trigger.toLowerCase()),
    );

    if (hasMatch) {
      // Don't cross-reference to the same museum
      const refMuseumLower = entry.ref.museum.toLowerCase();
      if (museumId === "rijksmuseum" && refMuseumLower.includes("rijksmuseum")) continue;
      if (museumId === "met" && refMuseumLower.includes("metropolitan")) continue;
      if (museumId === "aic" && refMuseumLower.includes("art institute")) continue;
      matches.push(entry.ref);
    }
  }

  return matches;
}

// =============================================================================
// 4. BIBLIOGRAPHY EXPORT
// =============================================================================

/** A full bibliography for a session */
export interface Bibliography {
  /** Session metadata */
  session: {
    museumName: string;
    museumId: string;
    visitDate: string;
    totalStops: number;
  };
  /** Individual citations */
  entries: BibliographyEntry[];
  /** Pre-formatted full bibliography text */
  formatted: {
    chicago: string;
    mla: string;
    bibtex: string;
  };
}

export interface BibliographyEntry {
  /** Stop order */
  stopOrder: number;
  /** Citation data */
  citationData: ArtworkCitationData;
  /** Formatted citations */
  chicago: string;
  mla: string;
  bibtex: string;
  /** Research notes for this stop (if any) */
  notes?: string;
}

/**
 * Build a complete bibliography from a tour session.
 */
export function buildBibliography(
  stops: VisitPlanStop[],
  museumName: string,
  museumId: string,
  museumCity: string,
  researchNotes: Record<string, string>,
  accessedDate: string = new Date().toISOString(),
): Bibliography {
  const entries: BibliographyEntry[] = [];

  for (const stop of stops) {
    const citationData = extractCitationData(stop, museumName, museumCity, museumId, accessedDate);
    entries.push({
      stopOrder: stop.order,
      citationData,
      chicago: formatChicagoCitation(citationData),
      mla: formatMLACitation(citationData),
      bibtex: formatBibTeXCitation(citationData),
      notes: researchNotes[stop.id],
    });
  }

  // Sort by stop order
  entries.sort((a, b) => a.stopOrder - b.stopOrder);

  // Build formatted full bibliography
  const chicagoHeader = `Bibliography — ${museumName}, visited ${formatAccessedDate(accessedDate, "chicago")}\n\n`;
  const mlaHeader = `Works Cited — ${museumName}, visited ${formatAccessedDate(accessedDate, "mla")}\n\n`;
  const bibtexHeader = `% Bibliography — ${museumName}\n% Generated by MuseStream on ${accessedDate.slice(0, 10)}\n\n`;

  return {
    session: {
      museumName,
      museumId,
      visitDate: accessedDate,
      totalStops: stops.length,
    },
    entries,
    formatted: {
      chicago: chicagoHeader + entries.map((e, i) => `${i + 1}. ${e.chicago}`).join("\n\n"),
      mla: mlaHeader + entries.map(e => e.mla).join("\n\n"),
      bibtex: bibtexHeader + entries.map(e => e.bibtex).join("\n\n"),
    },
  };
}

/**
 * Extract citation data from a VisitPlanStop.
 */
export function extractCitationData(
  stop: VisitPlanStop,
  museumName: string,
  museumCity: string,
  museumId: string,
  accessedDate: string = new Date().toISOString(),
): ArtworkCitationData {
  // Try to extract artist from title or narrative
  const artist = extractArtistFromStop(stop);
  const date = extractDateFromStop(stop);
  const medium = extractMediumFromStop(stop);

  // Build catalog URL
  const catalog = buildCatalogEntry(museumId, "", stop.title);

  return {
    artist,
    title: stop.title,
    date,
    medium,
    museum: museumName,
    city: museumCity,
    catalogUrl: catalog?.catalogUrl,
    accessedDate,
  };
}

/**
 * Catalogue fields that some stored tours carry on the narrative although the
 * VisitPlan types do not declare them.
 */
interface CatalogNarrativeFields {
  objectArtist?: string;
  objectDate?: string;
  objectMedium?: string;
}

function catalogNarrative(
  stop: VisitPlanStop,
): Partial<NonNullable<VisitPlanStop["narrative"]> & CatalogNarrativeFields> | undefined {
  return stop.narrative;
}

function extractArtistFromStop(stop: VisitPlanStop): string {
  // Check narrative fields for artist references
  const narrative = catalogNarrative(stop);
  if (narrative?.objectArtist) return narrative.objectArtist;

  // Try to extract from narration text
  const text = stopNarrationText(stop) || stop.shortSpokenText || "";
  // Common patterns: "by [Artist Name]", "[Artist Name]'s"
  const byMatch = text.match(/\bby ([A-Z][a-z]+ (?:van |de |von )?[A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/);
  if (byMatch) return byMatch[1];
  const possessiveMatch = text.match(/\b([A-Z][a-z]+ (?:van |de |von )?[A-Z][a-z]+(?:\s[A-Z][a-z]+)?)'s\b/);
  if (possessiveMatch) return possessiveMatch[1];

  return "Unknown";
}

function extractDateFromStop(stop: VisitPlanStop): string {
  const narrative = catalogNarrative(stop);
  if (narrative?.objectDate) return narrative.objectDate;

  const text = stopNarrationText(stop);
  // Match year patterns: "1889", "c. 1665", "1450-1475", "15 BCE"
  const dateMatch = text.match(/\b(c\.\s*)?(\d{3,4})(\s*[-–]\s*\d{3,4})?(\s*BCE?)?\b/);
  if (dateMatch) return dateMatch[0];

  return "n.d.";
}

function extractMediumFromStop(stop: VisitPlanStop): string | undefined {
  const narrative = catalogNarrative(stop);
  if (narrative?.objectMedium) return narrative.objectMedium;

  const text = stopNarrationText(stop);
  const mediumMatch = text.match(
    /\b(Oil on canvas|Tempera|Watercolor|Bronze|Marble|Limestone|Granite|Wood|Ceramic|Ink on paper|Mixed media|Fresco|Lithograph|Etching|Silver gelatin)\b/i,
  );
  return mediumMatch ? mediumMatch[0] : undefined;
}

// =============================================================================
// 5. RESEARCH NOTES — Persistent per-stop annotations
// =============================================================================

/** A single research note */
export interface ResearchNote {
  /** Unique note ID */
  id: string;
  /** Stop ID this note is attached to */
  stopId: string;
  /** Stop title for display */
  stopTitle: string;
  /** Museum ID */
  museumId: string;
  /** The note text */
  text: string;
  /** Tags (e.g., "composition", "provenance", "technique") */
  tags: string[];
  /** Created timestamp */
  createdAt: string;
  /** Last updated timestamp */
  updatedAt: string;
}

/** All notes for a visitor */
export interface ResearchNotebook {
  /** Visitor identifier (anonymous hash) */
  visitorId: string;
  /** Notes indexed by stop ID */
  notes: Record<string, ResearchNote>;
  /** Last updated */
  lastUpdatedAt: string;
}

const STORAGE_KEY = "musestream_research_notes";

/**
 * Load the research notebook from localStorage.
 */
export function loadResearchNotebook(): ResearchNotebook {
  if (typeof window === "undefined") {
    return { visitorId: "server", notes: {}, lastUpdatedAt: new Date().toISOString() };
  }
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch { /* ignore */ }
  return {
    visitorId: `visitor_${Date.now().toString(36)}`,
    notes: {},
    lastUpdatedAt: new Date().toISOString(),
  };
}

/**
 * Save the research notebook to localStorage.
 */
export function saveResearchNotebook(notebook: ResearchNotebook): void {
  if (typeof window === "undefined") return;
  try {
    notebook.lastUpdatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notebook));
  } catch { /* storage full — ignore */ }
}

let _noteCounter = 0;

/**
 * Add or update a research note for a stop.
 */
export function upsertResearchNote(
  notebook: ResearchNotebook,
  stopId: string,
  stopTitle: string,
  museumId: string,
  text: string,
  tags: string[] = [],
): ResearchNotebook {
  _noteCounter++;
  const now = new Date().toISOString();
  const existing = notebook.notes[stopId];

  const note: ResearchNote = existing
    ? { ...existing, text, tags, updatedAt: now }
    : {
        id: `note_${Date.now()}_${_noteCounter}`,
        stopId,
        stopTitle,
        museumId,
        text,
        tags,
        createdAt: now,
        updatedAt: now,
      };

  return {
    ...notebook,
    notes: { ...notebook.notes, [stopId]: note },
    lastUpdatedAt: now,
  };
}

/**
 * Delete a research note.
 */
export function deleteResearchNote(
  notebook: ResearchNotebook,
  stopId: string,
): ResearchNotebook {
  const { [stopId]: _, ...remaining } = notebook.notes;
  return { ...notebook, notes: remaining, lastUpdatedAt: new Date().toISOString() };
}

/**
 * Get all notes for a specific museum.
 */
export function getNotesForMuseum(notebook: ResearchNotebook, museumId: string): ResearchNote[] {
  return Object.values(notebook.notes).filter(n => n.museumId === museumId);
}

/**
 * Export all notes as plain text.
 */
export function exportNotesAsText(notebook: ResearchNotebook, museumId?: string): string {
  const notes = museumId
    ? getNotesForMuseum(notebook, museumId)
    : Object.values(notebook.notes);

  if (notes.length === 0) return "No research notes recorded.";

  const lines: string[] = [];
  lines.push(`Research Notes — Exported ${new Date().toLocaleDateString()}`);
  lines.push("═".repeat(60));
  lines.push("");

  for (const note of notes.sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    lines.push(`## ${note.stopTitle}`);
    if (note.tags.length > 0) lines.push(`Tags: ${note.tags.join(", ")}`);
    lines.push(`Date: ${new Date(note.createdAt).toLocaleDateString()}`);
    lines.push("");
    lines.push(note.text);
    lines.push("");
    lines.push("─".repeat(40));
    lines.push("");
  }

  return lines.join("\n");
}

/**
 * Suggested research tags.
 */
export const RESEARCH_TAGS = [
  "composition", "technique", "provenance", "iconography", "color",
  "condition", "attribution", "dating", "influence", "reception",
  "context", "symbolism", "materiality", "conservation", "comparison",
] as const;

// =============================================================================
// RESET (for testing)
// =============================================================================

export function _resetScholarlyStore(): void {
  _noteCounter = 0;
}
