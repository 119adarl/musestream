/**
 * Artwork Image Pipeline
 *
 * Normalizes image URLs across all museum providers (AIC, Met, Rijks),
 * generates blur placeholders for instant loading, and pre-fetches
 * upcoming stop images for seamless transitions.
 *
 * Provider URL patterns:
 *   AIC:  https://www.artic.edu/iiif/2/{image_id}/full/{width},/0/default.jpg
 *   Met:  primaryImage / primaryImageSmall (absolute URLs)
 *   Rijks: webImage.url (absolute URL, can append ?w={width})
 */

// =============================================================================
// TYPES
// =============================================================================

export type ImageSize = "thumb" | "medium" | "full";

export interface ArtworkImageSource {
  imageUrl?: string;
  /** AIC-specific: raw image_id for IIIF construction */
  imageId?: string;
  /** Met-specific: full-res primary image */
  primaryImage?: string;
  /** Met-specific: small primary image */
  primaryImageSmall?: string;
  /** Rijks-specific: webImage URL */
  webImageUrl?: string;
  /** Provider identifier */
  provider?: string;
  /** Public domain flag */
  isPublicDomain?: boolean;
}

export interface ResolvedImage {
  url: string;
  urlSmall: string;
  urlThumb: string;
  isPublicDomain: boolean;
}

// =============================================================================
// AIC IIIF URL BUILDER
// =============================================================================

const AIC_IIIF_BASE = "https://www.artic.edu/iiif/2";

const SIZE_MAP: Record<ImageSize, number> = {
  thumb: 200,
  medium: 600,
  full: 843,
};

function buildAICImageUrl(imageId: string, size: ImageSize): string {
  return `${AIC_IIIF_BASE}/${imageId}/full/${SIZE_MAP[size]},/0/default.jpg`;
}

// =============================================================================
// RIJKS URL RESIZER
// =============================================================================

function resizeRijksUrl(url: string, width: number): string {
  try {
    const u = new URL(url);
    u.searchParams.set("w", String(width));
    return u.toString();
  } catch {
    return url;
  }
}

// =============================================================================
// CORE: extractImageUrl
// =============================================================================

/**
 * Normalize image URL across all three providers.
 * Returns null if no image is available.
 */
export function extractImageUrl(
  artwork: ArtworkImageSource,
  size: ImageSize = "medium",
): string | null {
  // AIC: use image_id to build IIIF URL
  if (artwork.imageId) {
    return buildAICImageUrl(artwork.imageId, size);
  }

  // Met: use primaryImage or primaryImageSmall
  if (artwork.primaryImage || artwork.primaryImageSmall) {
    if (size === "thumb" || size === "medium") {
      return artwork.primaryImageSmall || artwork.primaryImage || null;
    }
    return artwork.primaryImage || artwork.primaryImageSmall || null;
  }

  // Rijks: use webImage URL with width parameter
  if (artwork.webImageUrl) {
    return resizeRijksUrl(artwork.webImageUrl, SIZE_MAP[size]);
  }

  // Generic: use whatever imageUrl is set
  if (artwork.imageUrl) {
    return artwork.imageUrl;
  }

  return null;
}

/**
 * Resolve all three sizes at once for a given artwork.
 */
export function resolveAllSizes(artwork: ArtworkImageSource): ResolvedImage | null {
  const url = extractImageUrl(artwork, "full");
  if (!url) return null;

  return {
    url,
    urlSmall: extractImageUrl(artwork, "medium") || url,
    urlThumb: extractImageUrl(artwork, "thumb") || url,
    isPublicDomain: isPublicDomain(artwork),
  };
}

// =============================================================================
// PUBLIC DOMAIN CHECK
// =============================================================================

/**
 * Check if an artwork image is in the public domain.
 * AIC and Met both expose this flag; Rijks uses permitDownload.
 */
export function isPublicDomain(artwork: ArtworkImageSource): boolean {
  if (artwork.isPublicDomain !== undefined) {
    return artwork.isPublicDomain;
  }
  // Default to true for AIC (most are public domain)
  if (artwork.provider === "aic") return true;
  // Default conservative for unknown providers
  return false;
}

// =============================================================================
// BLUR PLACEHOLDER
// =============================================================================

/**
 * Generate a tiny base64-encoded SVG placeholder for instant loading.
 * This runs server-side or build-time. For a true blurhash, use
 * the plaiceholder library at build time. This provides a lightweight
 * gradient-based placeholder as a client-side fallback.
 */
export function generateBlurPlaceholder(
  dominantColor?: string,
): string {
  const color = dominantColor || "#e7e5e4";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 5">
    <filter id="b" color-interpolation-filters="sRGB">
      <feGaussianBlur stdDeviation="1"/>
    </filter>
    <rect width="8" height="5" fill="${color}" filter="url(#b)"/>
  </svg>`;
  const encoded = typeof Buffer !== "undefined"
    ? Buffer.from(svg).toString("base64")
    : btoa(svg);
  return `data:image/svg+xml;base64,${encoded}`;
}

// =============================================================================
// PREFETCH
// =============================================================================

/**
 * Emit <link rel="preload"> hints for the next N stops' images.
 * Call this from a client component to warm the browser cache.
 * Returns the URLs that were prefetched (for testing).
 */
export function prefetchStopImages(
  stops: Array<{ imageUrl?: string | null }>,
  currentIndex: number,
  lookAhead: number = 2,
): string[] {
  if (typeof document === "undefined") return [];

  const urls: string[] = [];

  for (let i = currentIndex + 1; i <= currentIndex + lookAhead && i < stops.length; i++) {
    const url = stops[i]?.imageUrl;
    if (!url) continue;

    const existing = document.querySelector(`link[href="${url}"]`);
    if (existing) continue;

    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.href = url;
    document.head.appendChild(link);
    urls.push(url);
  }

  return urls;
}

// =============================================================================
// HELPERS FOR TOUR GENERATION
// =============================================================================

/**
 * Map ExhibitData fields to an ArtworkImageSource for extraction.
 */
export function exhibitToImageSource(exhibit: {
  imageUrl?: string;
  dataSource?: string;
  sourceUrl?: string;
}): ArtworkImageSource {
  const provider = (exhibit.dataSource || "").toLowerCase();

  // AIC exhibits store IIIF URL — extract the image_id
  let imageId: string | undefined;
  if (provider.includes("aic") && exhibit.imageUrl) {
    const match = exhibit.imageUrl.match(/iiif\/2\/([^/]+)\//);
    if (match) imageId = match[1];
  }

  return {
    imageUrl: exhibit.imageUrl,
    imageId,
    provider: provider.includes("aic") ? "aic"
      : provider.includes("met") ? "met"
      : provider.includes("rijks") ? "rijks"
      : undefined,
  };
}

/**
 * Enrich a stop with resolved image URLs.
 * Called during tour generation to embed image data into each stop.
 */
export function enrichStopWithImages(
  exhibit: { imageUrl?: string; dataSource?: string; sourceUrl?: string },
): {
  imageUrl: string | undefined;
  imageUrlSmall: string | undefined;
  blurHash: string;
  isPublicDomain: boolean;
} {
  const source = exhibitToImageSource(exhibit);
  const resolved = resolveAllSizes(source);

  if (!resolved) {
    return {
      imageUrl: undefined,
      imageUrlSmall: undefined,
      blurHash: generateBlurPlaceholder(),
      isPublicDomain: false,
    };
  }

  return {
    imageUrl: resolved.url,
    imageUrlSmall: resolved.urlSmall,
    blurHash: generateBlurPlaceholder(),
    isPublicDomain: resolved.isPublicDomain,
  };
}
