/**
 * =============================================================================
 * SEO — SCHEMA.ORG STRUCTURED DATA (JSON-LD)
 * =============================================================================
 *
 * Generates JSON-LD structured data for Google rich results:
 *
 * 1. Organization     — MuseStream itself
 * 2. WebSite          — Sitelinks search box
 * 3. TouristAttraction — Museum profiles
 * 4. Place            — Museum location with geo coordinates
 * 5. TouristTrip      — Individual audio tours
 * 6. BreadcrumbList   — Navigation breadcrumbs
 * 7. FAQPage          — City landing pages with FAQ schema
 * 8. BlogPosting      — Blog articles
 *
 * See: https://developers.google.com/search/docs/appearance/structured-data
 * =============================================================================
 */

import { SITE_NAME, SITE_URL, SITE_DESCRIPTION, canonicalUrl } from "./config";

// =============================================================================
// JSON-LD WRAPPER
// =============================================================================

/**
 * Generate a <script type="application/ld+json"> tag content.
 * Can be embedded via Next.js Metadata API or as a raw script tag.
 */
export function jsonLd(data: Record<string, unknown>): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    ...data,
  };
}

// =============================================================================
// ORGANIZATION
// =============================================================================

export function organizationSchema(): Record<string, unknown> {
  return jsonLd({
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/logo.png`,
    description: SITE_DESCRIPTION,
    sameAs: [
      "https://twitter.com/musestream",
      "https://www.instagram.com/musestream",
    ],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      email: "support@musestream.app",
    },
  });
}

// =============================================================================
// WEBSITE + SITELINKS SEARCH BOX
// =============================================================================

export function websiteSchema(): Record<string, unknown> {
  return jsonLd({
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/start?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  });
}

// =============================================================================
// TOURIST ATTRACTION (Museum Profile)
// =============================================================================

export interface MuseumStructuredData {
  name: string;
  slug: string;
  description?: string;
  city: string;
  country: string;
  address?: string;
  imageUrl?: string;
  officialWebsite?: string;
  openingHours?: string[];
  geo?: { lat: number; lng: number };
  objectCount?: number;
  galleryCount?: number;
  rating?: { value: number; count: number };
}

export function touristAttractionSchema(
  museum: MuseumStructuredData,
): Record<string, unknown> {
  const schema: Record<string, unknown> = {
    "@type": ["TouristAttraction", "Museum"],
    name: museum.name,
    url: canonicalUrl(`/museums/${museum.slug}`),
    description:
      museum.description ||
      `Explore ${museum.name} with MuseStream audio tours. Located in ${museum.city}, ${museum.country}.`,
    address: {
      "@type": "PostalAddress",
      addressLocality: museum.city,
      addressCountry: museum.country,
      ...(museum.address ? { streetAddress: museum.address } : {}),
    },
    isAccessibleForFree: true,
    touristType: "Cultural tourist",
  };

  if (museum.imageUrl) {
    schema.image = museum.imageUrl;
  }

  if (museum.officialWebsite) {
    schema.sameAs = [museum.officialWebsite];
  }

  if (museum.openingHours?.length) {
    schema.openingHoursSpecification = museum.openingHours.map((h) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: h,
    }));
  }

  if (museum.geo) {
    schema.geo = {
      "@type": "GeoCoordinates",
      latitude: museum.geo.lat,
      longitude: museum.geo.lng,
    };
  }

  if (museum.rating) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: museum.rating.value,
      reviewCount: museum.rating.count,
      bestRating: 5,
      worstRating: 1,
    };
  }

  // Add available tours as offers
  schema.makesOffer = {
    "@type": "Offer",
    name: `${museum.name} Audio Tour`,
    description: `AI-powered personalized audio tour of ${museum.name}`,
    price: "0",
    priceCurrency: "USD",
    availability: "https://schema.org/InStock",
    url: canonicalUrl(`/museums/${museum.slug}`),
    seller: {
      "@type": "Organization",
      name: SITE_NAME,
    },
  };

  return jsonLd(schema);
}

// =============================================================================
// TOURIST TRIP (Tour)
// =============================================================================

export interface TourStructuredData {
  name: string;
  museumName: string;
  museumSlug: string;
  description?: string;
  durationMinutes?: number;
  stopCount?: number;
  language?: string;
  imageUrl?: string;
}

export function touristTripSchema(
  tour: TourStructuredData,
): Record<string, unknown> {
  const schema: Record<string, unknown> = {
    "@type": "TouristTrip",
    name: tour.name,
    description:
      tour.description ||
      `Audio tour of ${tour.museumName} with ${tour.stopCount || "multiple"} stops.`,
    touristType: "Cultural tourist",
    provider: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
    itinerary: {
      "@type": "ItemList",
      numberOfItems: tour.stopCount || 0,
    },
  };

  if (tour.durationMinutes) {
    schema.estimatedFlightDuration = `PT${tour.durationMinutes}M`; // ISO 8601 duration
  }

  if (tour.language) {
    schema.inLanguage = tour.language;
  }

  if (tour.imageUrl) {
    schema.image = tour.imageUrl;
  }

  return jsonLd(schema);
}

// =============================================================================
// BREADCRUMBS
// =============================================================================

export interface Breadcrumb {
  name: string;
  path: string;
}

export function breadcrumbSchema(
  items: Breadcrumb[],
): Record<string, unknown> {
  return jsonLd({
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: canonicalUrl(item.path),
    })),
  });
}

// =============================================================================
// FAQ PAGE (for city landing pages)
// =============================================================================

export interface FAQItem {
  question: string;
  answer: string;
}

export function faqSchema(items: FAQItem[]): Record<string, unknown> {
  return jsonLd({
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  });
}

// =============================================================================
// BLOG POSTING
// =============================================================================

export interface BlogPostStructuredData {
  title: string;
  slug: string;
  excerpt: string;
  author: string;
  publishedAt: string;
  updatedAt?: string;
  imageUrl?: string;
  tags?: string[];
}

export function blogPostingSchema(
  post: BlogPostStructuredData,
): Record<string, unknown> {
  return jsonLd({
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    url: canonicalUrl(`/blog/${post.slug}`),
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    author: {
      "@type": "Person",
      name: post.author,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/logo.png`,
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl(`/blog/${post.slug}`),
    },
    ...(post.imageUrl ? { image: post.imageUrl } : {}),
    ...(post.tags ? { keywords: post.tags.join(", ") } : {}),
  });
}

// =============================================================================
// LOCAL BUSINESS (for city landing pages)
// =============================================================================

export function localBusinessListSchema(
  cityName: string,
  museums: MuseumStructuredData[],
): Record<string, unknown> {
  return jsonLd({
    "@type": "ItemList",
    name: `Museum Tours in ${cityName}`,
    description: `Discover ${museums.length} museum audio tours in ${cityName}`,
    numberOfItems: museums.length,
    itemListElement: museums.map((museum, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: touristAttractionSchema(museum),
    })),
  });
}
