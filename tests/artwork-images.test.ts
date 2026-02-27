/**
 * Artwork Image Pipeline Tests
 *
 * Covers:
 *   - extractImageUrl across AIC, Met, Rijks providers
 *   - isPublicDomain correctness
 *   - Graceful handling of missing images
 *   - Image prefetch targeting correct stops
 *   - Blur placeholder generation
 *   - enrichStopWithImages integration
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  extractImageUrl,
  isPublicDomain,
  resolveAllSizes,
  generateBlurPlaceholder,
  prefetchStopImages,
  enrichStopWithImages,
  exhibitToImageSource,
  type ArtworkImageSource,
} from "@/lib/images/artwork-images";

// =============================================================================
// FIXTURES
// =============================================================================

const AIC_ARTWORK: ArtworkImageSource = {
  imageId: "e966799b-97ee-1cc6-bd2f-a94b4b8bb8f9",
  provider: "aic",
  isPublicDomain: true,
};

const MET_ARTWORK: ArtworkImageSource = {
  primaryImage: "https://images.metmuseum.org/CRDImages/ep/original/DP-12345-001.jpg",
  primaryImageSmall: "https://images.metmuseum.org/CRDImages/ep/web-large/DP-12345-001.jpg",
  provider: "met",
  isPublicDomain: true,
};

const RIJKS_ARTWORK: ArtworkImageSource = {
  webImageUrl: "https://lh3.googleusercontent.com/SomeRijksImage",
  provider: "rijks",
  isPublicDomain: false,
};

const GENERIC_ARTWORK: ArtworkImageSource = {
  imageUrl: "https://example.com/artwork.jpg",
  provider: "unknown",
};

const NO_IMAGE_ARTWORK: ArtworkImageSource = {
  provider: "met",
};

// =============================================================================
// extractImageUrl
// =============================================================================

describe("extractImageUrl", () => {
  describe("AIC provider (IIIF)", () => {
    it("builds thumb URL from image_id", () => {
      const url = extractImageUrl(AIC_ARTWORK, "thumb");
      expect(url).toBe(
        "https://www.artic.edu/iiif/2/e966799b-97ee-1cc6-bd2f-a94b4b8bb8f9/full/200,/0/default.jpg",
      );
    });

    it("builds medium URL from image_id", () => {
      const url = extractImageUrl(AIC_ARTWORK, "medium");
      expect(url).toBe(
        "https://www.artic.edu/iiif/2/e966799b-97ee-1cc6-bd2f-a94b4b8bb8f9/full/600,/0/default.jpg",
      );
    });

    it("builds full URL from image_id", () => {
      const url = extractImageUrl(AIC_ARTWORK, "full");
      expect(url).toBe(
        "https://www.artic.edu/iiif/2/e966799b-97ee-1cc6-bd2f-a94b4b8bb8f9/full/843,/0/default.jpg",
      );
    });

    it("defaults to medium size when no size specified", () => {
      const url = extractImageUrl(AIC_ARTWORK);
      expect(url).toContain("/600,/");
    });
  });

  describe("Met provider", () => {
    it("returns primaryImageSmall for thumb size", () => {
      const url = extractImageUrl(MET_ARTWORK, "thumb");
      expect(url).toBe(MET_ARTWORK.primaryImageSmall);
    });

    it("returns primaryImageSmall for medium size", () => {
      const url = extractImageUrl(MET_ARTWORK, "medium");
      expect(url).toBe(MET_ARTWORK.primaryImageSmall);
    });

    it("returns primaryImage for full size", () => {
      const url = extractImageUrl(MET_ARTWORK, "full");
      expect(url).toBe(MET_ARTWORK.primaryImage);
    });

    it("falls back to primaryImage when primaryImageSmall is missing", () => {
      const artwork: ArtworkImageSource = {
        primaryImage: "https://images.metmuseum.org/large.jpg",
        provider: "met",
      };
      const url = extractImageUrl(artwork, "thumb");
      expect(url).toBe("https://images.metmuseum.org/large.jpg");
    });
  });

  describe("Rijks provider", () => {
    it("appends width parameter for thumb", () => {
      const url = extractImageUrl(RIJKS_ARTWORK, "thumb");
      expect(url).toContain("w=200");
    });

    it("appends width parameter for medium", () => {
      const url = extractImageUrl(RIJKS_ARTWORK, "medium");
      expect(url).toContain("w=600");
    });

    it("appends width parameter for full", () => {
      const url = extractImageUrl(RIJKS_ARTWORK, "full");
      expect(url).toContain("w=843");
    });
  });

  describe("Generic / fallback", () => {
    it("returns generic imageUrl when no provider-specific fields", () => {
      const url = extractImageUrl(GENERIC_ARTWORK, "medium");
      expect(url).toBe("https://example.com/artwork.jpg");
    });

    it("returns null when no image data at all", () => {
      const url = extractImageUrl(NO_IMAGE_ARTWORK, "medium");
      expect(url).toBeNull();
    });

    it("returns null for empty artwork", () => {
      const url = extractImageUrl({});
      expect(url).toBeNull();
    });
  });
});

// =============================================================================
// resolveAllSizes
// =============================================================================

describe("resolveAllSizes", () => {
  it("returns all three sizes for AIC artwork", () => {
    const result = resolveAllSizes(AIC_ARTWORK);
    expect(result).not.toBeNull();
    expect(result!.url).toContain("/843,/");
    expect(result!.urlSmall).toContain("/600,/");
    expect(result!.urlThumb).toContain("/200,/");
    expect(result!.isPublicDomain).toBe(true);
  });

  it("returns null for artwork without images", () => {
    expect(resolveAllSizes(NO_IMAGE_ARTWORK)).toBeNull();
  });
});

// =============================================================================
// isPublicDomain
// =============================================================================

describe("isPublicDomain", () => {
  it("returns true when isPublicDomain flag is true", () => {
    expect(isPublicDomain({ isPublicDomain: true })).toBe(true);
  });

  it("returns false when isPublicDomain flag is false", () => {
    expect(isPublicDomain({ isPublicDomain: false })).toBe(false);
  });

  it("defaults to true for AIC provider", () => {
    expect(isPublicDomain({ provider: "aic" })).toBe(true);
  });

  it("defaults to false for unknown providers", () => {
    expect(isPublicDomain({ provider: "unknown" })).toBe(false);
    expect(isPublicDomain({})).toBe(false);
  });

  it("explicit flag overrides provider default", () => {
    expect(isPublicDomain({ provider: "aic", isPublicDomain: false })).toBe(false);
  });
});

// =============================================================================
// generateBlurPlaceholder
// =============================================================================

describe("generateBlurPlaceholder", () => {
  it("returns a base64-encoded data URI", () => {
    const placeholder = generateBlurPlaceholder();
    expect(placeholder).toMatch(/^data:image\/svg\+xml;base64,/);
  });

  it("uses provided dominant color", () => {
    const placeholder = generateBlurPlaceholder("#ff5500");
    const decoded = Buffer.from(
      placeholder.replace("data:image/svg+xml;base64,", ""),
      "base64",
    ).toString("utf-8");
    expect(decoded).toContain("#ff5500");
  });

  it("uses default stone color when no color provided", () => {
    const placeholder = generateBlurPlaceholder();
    const decoded = Buffer.from(
      placeholder.replace("data:image/svg+xml;base64,", ""),
      "base64",
    ).toString("utf-8");
    expect(decoded).toContain("#e7e5e4");
  });
});

// =============================================================================
// prefetchStopImages
// =============================================================================

describe("prefetchStopImages", () => {
  let appendedLinks: Array<{ rel: string; as: string; href: string }>;

  beforeEach(() => {
    appendedLinks = [];
    const mockHead = {
      appendChild: (link: { rel: string; as: string; href: string }) => {
        appendedLinks.push(link);
      },
    };

    vi.stubGlobal("document", {
      head: mockHead,
      querySelector: () => null, // no existing preload links
      createElement: (tag: string) => {
        if (tag === "link") return { rel: "", as: "", href: "" };
        return {};
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("preloads the next 2 stops by default", () => {
    const stops = [
      { imageUrl: "https://example.com/1.jpg" },
      { imageUrl: "https://example.com/2.jpg" },
      { imageUrl: "https://example.com/3.jpg" },
      { imageUrl: "https://example.com/4.jpg" },
    ];

    const urls = prefetchStopImages(stops, 0);
    expect(urls).toHaveLength(2);
    expect(urls).toContain("https://example.com/2.jpg");
    expect(urls).toContain("https://example.com/3.jpg");
  });

  it("does not preload current stop", () => {
    const stops = [
      { imageUrl: "https://example.com/1.jpg" },
      { imageUrl: "https://example.com/2.jpg" },
    ];

    const urls = prefetchStopImages(stops, 0);
    expect(urls).not.toContain("https://example.com/1.jpg");
  });

  it("handles stops without images gracefully", () => {
    const stops = [
      { imageUrl: "https://example.com/1.jpg" },
      { imageUrl: null },
      { imageUrl: "https://example.com/3.jpg" },
    ];

    const urls = prefetchStopImages(stops, 0);
    expect(urls).toHaveLength(1);
    expect(urls).toContain("https://example.com/3.jpg");
  });

  it("handles being at the end of the tour", () => {
    const stops = [
      { imageUrl: "https://example.com/1.jpg" },
    ];

    const urls = prefetchStopImages(stops, 0);
    expect(urls).toHaveLength(0);
  });

  it("respects custom lookAhead parameter", () => {
    const stops = [
      { imageUrl: "https://example.com/1.jpg" },
      { imageUrl: "https://example.com/2.jpg" },
      { imageUrl: "https://example.com/3.jpg" },
      { imageUrl: "https://example.com/4.jpg" },
      { imageUrl: "https://example.com/5.jpg" },
    ];

    const urls = prefetchStopImages(stops, 0, 3);
    expect(urls).toHaveLength(3);
  });
});

// =============================================================================
// exhibitToImageSource
// =============================================================================

describe("exhibitToImageSource", () => {
  it("extracts AIC image_id from IIIF URL", () => {
    const source = exhibitToImageSource({
      imageUrl: "https://www.artic.edu/iiif/2/abc-123-def/full/400,/0/default.jpg",
      dataSource: "aic",
    });
    expect(source.imageId).toBe("abc-123-def");
    expect(source.provider).toBe("aic");
  });

  it("identifies Met provider", () => {
    const source = exhibitToImageSource({
      imageUrl: "https://images.metmuseum.org/something.jpg",
      dataSource: "met-api",
    });
    expect(source.provider).toBe("met");
  });

  it("identifies Rijks provider", () => {
    const source = exhibitToImageSource({
      imageUrl: "https://lh3.googleusercontent.com/something",
      dataSource: "rijks-api",
    });
    expect(source.provider).toBe("rijks");
  });

  it("handles unknown provider gracefully", () => {
    const source = exhibitToImageSource({
      imageUrl: "https://example.com/art.jpg",
      dataSource: "custom",
    });
    expect(source.provider).toBeUndefined();
    expect(source.imageUrl).toBe("https://example.com/art.jpg");
  });
});

// =============================================================================
// enrichStopWithImages
// =============================================================================

describe("enrichStopWithImages", () => {
  it("enriches an AIC exhibit with proper URLs", () => {
    const result = enrichStopWithImages({
      imageUrl: "https://www.artic.edu/iiif/2/my-image-id/full/400,/0/default.jpg",
      dataSource: "aic",
    });
    expect(result.imageUrl).toContain("my-image-id");
    expect(result.imageUrl).toContain("/843,/");
    expect(result.imageUrlSmall).toContain("/600,/");
    expect(result.blurHash).toMatch(/^data:image\/svg\+xml;base64,/);
  });

  it("returns undefined URLs for exhibits without images", () => {
    const result = enrichStopWithImages({
      dataSource: "met",
    });
    expect(result.imageUrl).toBeUndefined();
    expect(result.imageUrlSmall).toBeUndefined();
    expect(result.blurHash).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(result.isPublicDomain).toBe(false);
  });

  it("always returns a blur placeholder", () => {
    const withImage = enrichStopWithImages({
      imageUrl: "https://example.com/art.jpg",
    });
    const withoutImage = enrichStopWithImages({});

    expect(withImage.blurHash).toBeTruthy();
    expect(withoutImage.blurHash).toBeTruthy();
  });
});

// =============================================================================
// Missing / broken image handling
// =============================================================================

describe("graceful degradation", () => {
  it("extractImageUrl never throws for any input", () => {
    const inputs: ArtworkImageSource[] = [
      {},
      { imageUrl: "" },
      { imageId: "" },
      { primaryImage: "", primaryImageSmall: "" },
      { webImageUrl: "" },
      { provider: "aic" },
      { provider: "met" },
      { provider: "rijks" },
    ];

    for (const input of inputs) {
      expect(() => extractImageUrl(input, "medium")).not.toThrow();
    }
  });

  it("resolveAllSizes returns null rather than partial data", () => {
    const result = resolveAllSizes({});
    expect(result).toBeNull();
  });

  it("enrichStopWithImages returns valid structure even with empty input", () => {
    const result = enrichStopWithImages({});
    expect(result).toHaveProperty("imageUrl");
    expect(result).toHaveProperty("imageUrlSmall");
    expect(result).toHaveProperty("blurHash");
    expect(result).toHaveProperty("isPublicDomain");
  });
});
