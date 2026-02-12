/**
 * =============================================================================
 * SEO — CITY LANDING PAGE DATA
 * =============================================================================
 *
 * Generates SEO content for localized city landing pages.
 * e.g., /new-york-museum-tours, /paris-museum-guides
 *
 * Content strategy:
 * - Unique H1 + meta description per city
 * - Museum count + list
 * - FAQ schema (3-5 questions per city)
 * - Internal links to museum profiles
 *
 * =============================================================================
 */

import { WORLD_MUSEUMS } from "@/lib/providers/world-museums";
import type { MuseumSearchResult } from "@/lib/providers/types";
import { cityToSlug, slugToCity } from "./config";
import type { FAQItem } from "./structured-data";

// =============================================================================
// TYPES
// =============================================================================

export interface CityPageData {
  city: string;
  slug: string;
  country: string;
  museums: MuseumSearchResult[];
  heading: string;
  subheading: string;
  metaTitle: string;
  metaDescription: string;
  faq: FAQItem[];
}

// =============================================================================
// CITY INDEX
// =============================================================================

/**
 * Get all unique cities from the museum database.
 * Returns city names with their slugs.
 */
export function getAllCities(): Array<{ city: string; slug: string; country: string; count: number }> {
  const cityMap = new Map<string, { country: string; count: number }>();

  for (const museum of WORLD_MUSEUMS) {
    const existing = cityMap.get(museum.city);
    if (existing) {
      existing.count++;
    } else {
      cityMap.set(museum.city, {
        country: museum.country || "",
        count: 1,
      });
    }
  }

  return Array.from(cityMap.entries())
    .map(([city, data]) => ({
      city,
      slug: `${cityToSlug(city)}-museum-tours`,
      country: data.country,
      count: data.count,
    }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Get museums for a specific city.
 */
export function getMuseumsForCity(cityName: string): MuseumSearchResult[] {
  return WORLD_MUSEUMS.filter(
    (m) => m.city.toLowerCase() === cityName.toLowerCase(),
  );
}

// =============================================================================
// CITY PAGE DATA GENERATION
// =============================================================================

/**
 * Generate full page data for a city landing page.
 */
export function getCityPageData(citySlug: string): CityPageData | null {
  // Extract city name from slug (e.g., "new-york-museum-tours" → "New York")
  const cityPart = citySlug.replace(/-museum-tours$/, "");
  const cityName = slugToCity(cityPart);

  const museums = getMuseumsForCity(cityName);
  if (museums.length === 0) return null;

  const country = museums[0]?.country || "";
  const count = museums.length;

  return {
    city: cityName,
    slug: citySlug,
    country,
    museums,
    heading: `Museum Tours in ${cityName}`,
    subheading: `Explore ${count} museum${count > 1 ? "s" : ""} in ${cityName} with free AI-powered audio guides. Put on headphones and discover art, history, and culture at your own pace.`,
    metaTitle: `${cityName} Museum Tours — Free Audio Guides for ${count} Museums`,
    metaDescription: `Discover the best museum tours in ${cityName}. Free AI audio guides for ${museums.map((m) => m.name).slice(0, 3).join(", ")}${count > 3 ? `, and ${count - 3} more` : ""}. Available in 10+ languages.`,
    faq: generateCityFAQ(cityName, museums),
  };
}

// =============================================================================
// FAQ GENERATION
// =============================================================================

function generateCityFAQ(city: string, museums: MuseumSearchResult[]): FAQItem[] {
  const museumNames = museums.map((m) => m.name);
  const topMuseums = museumNames.slice(0, 3).join(", ");

  return [
    {
      question: `What museums in ${city} have audio tours?`,
      answer: `MuseStream offers free AI-powered audio tours for ${museumNames.length} museums in ${city}, including ${topMuseums}${museumNames.length > 3 ? `, and ${museumNames.length - 3} more` : ""}. Simply put on headphones and start exploring.`,
    },
    {
      question: `Are MuseStream audio tours in ${city} free?`,
      answer: `Yes! MuseStream offers a free tier that includes 1 tour per month. For unlimited tours, the Plus plan is $4.99/month and the Pro plan is $9.99/month. All plans include AI-personalized narration in 10+ languages.`,
    },
    {
      question: `Do I need internet to use MuseStream in ${city} museums?`,
      answer: `MuseStream works best with an internet connection, but you can download tours before your visit for offline use. This is especially useful in museums where WiFi can be spotty.`,
    },
    {
      question: `What languages are ${city} museum tours available in?`,
      answer: `MuseStream audio tours are available in English, Spanish, French, German, Italian, Portuguese, Dutch, Hebrew, Arabic, Japanese, Korean, and Chinese. The AI adapts the narration to your chosen language.`,
    },
    {
      question: `How long are MuseStream tours at ${city} museums?`,
      answer: `Tour length adapts to your preferences. Quick visits are 20-30 minutes, standard tours are 45-60 minutes, and deep dives can be 90+ minutes. You can always pause, skip stops, or end early.`,
    },
  ];
}
