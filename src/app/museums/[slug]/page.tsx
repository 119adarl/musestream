/**
 * =============================================================================
 * MUSEUM PROFILE PAGE — /museums/[slug]
 * =============================================================================
 *
 * Server-side rendered museum profile page.
 * Purpose: SEO landing page for each museum with structured data.
 *
 * SEO features:
 * - Dynamic generateMetadata with OpenGraph + Twitter cards
 * - JSON-LD (TouristAttraction + BreadcrumbList)
 * - Canonical URL
 * - ISR with 1-hour revalidation
 *
 * Content:
 * - Museum info (name, city, address, hours)
 * - Available tour types
 * - Gallery highlights
 * - CTA to start a tour
 *
 * =============================================================================
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { buildMetadata, museumProfilePath, cityLandingPath, SITE_NAME } from "@/lib/seo/config";
import { touristAttractionSchema, breadcrumbSchema } from "@/lib/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import { WORLD_MUSEUMS } from "@/lib/providers/world-museums";

// =============================================================================
// ISR REVALIDATION
// =============================================================================

export const revalidate = 3600; // 1 hour

// =============================================================================
// STATIC PARAMS (pre-build popular museums)
// =============================================================================

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return WORLD_MUSEUMS.map((m) => ({ slug: m.id }));
}

// =============================================================================
// METADATA
// =============================================================================

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata(
  { params }: PageProps,
): Promise<Metadata> {
  const { slug } = await params;
  const museum = await resolveMuseum(slug);
  if (!museum) return buildMetadata({ title: "Museum Not Found", noIndex: true });

  return buildMetadata({
    title: `${museum.name} Audio Tours — Free Guided Museum Experience`,
    description: `Explore ${museum.name} in ${museum.city} with free AI-powered audio tours. ${museum.galleryCount || "Multiple"} galleries, personalized narration, available in 10+ languages.`,
    path: museumProfilePath(slug),
    ogImage: museum.imageUrl,
  });
}

// =============================================================================
// PAGE COMPONENT
// =============================================================================

export default async function MuseumProfilePage({ params }: PageProps) {
  const { slug } = await params;
  const museum = await resolveMuseum(slug);
  if (!museum) notFound();

  const structuredData = [
    touristAttractionSchema({
      name: museum.name,
      slug,
      description: museum.description,
      city: museum.city,
      country: museum.country,
      address: museum.address,
      imageUrl: museum.imageUrl,
      officialWebsite: museum.officialWebsite,
      objectCount: museum.objectCount,
      galleryCount: museum.galleryCount,
    }),
    breadcrumbSchema([
      { name: "Home", path: "/" },
      { name: `${museum.city} Museums`, path: cityLandingPath(museum.city) },
      { name: museum.name, path: museumProfilePath(slug) },
    ]),
  ];

  return (
    <>
      <JsonLd data={structuredData} />

      <article className="max-w-3xl mx-auto px-4 py-8">
        {/* Breadcrumb nav */}
        <nav aria-label="Breadcrumb" className="text-sm text-stone-500 mb-6">
          <ol className="flex items-center gap-1.5">
            <li>
              <Link href="/" className="hover:text-stone-800 transition-colors">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link
                href={cityLandingPath(museum.city)}
                className="hover:text-stone-800 transition-colors"
              >
                {museum.city} Museums
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li className="text-stone-800 font-medium" aria-current="page">
              {museum.name}
            </li>
          </ol>
        </nav>

        {/* Hero section */}
        <header className="mb-8">
          <h1 className="font-serif text-3xl md:text-4xl text-stone-900 mb-3">
            {museum.name}
          </h1>
          <p className="text-lg text-stone-600 mb-4">
            {museum.city}, {museum.country}
            {museum.address && (
              <span className="block text-sm mt-1">{museum.address}</span>
            )}
          </p>

          {museum.description && (
            <p className="text-stone-700 leading-relaxed">
              {museum.description}
            </p>
          )}
        </header>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          {museum.galleryCount && museum.galleryCount > 0 && (
            <div className="bg-stone-50 rounded-xl p-4 text-center">
              <p className="text-2xl font-semibold text-stone-900">
                {museum.galleryCount}
              </p>
              <p className="text-sm text-stone-500">Galleries</p>
            </div>
          )}
          {museum.objectCount && museum.objectCount > 0 && (
            <div className="bg-stone-50 rounded-xl p-4 text-center">
              <p className="text-2xl font-semibold text-stone-900">
                {museum.objectCount.toLocaleString()}
              </p>
              <p className="text-sm text-stone-500">Objects</p>
            </div>
          )}
        </div>

        {/* Features list for SEO content */}
        <section className="mb-8">
          <h2 className="font-serif text-xl text-stone-900 mb-4">
            What You Get with {SITE_NAME}
          </h2>
          <ul className="space-y-3 text-stone-700">
            <li className="flex items-start gap-3">
              <span className="text-emerald-600 mt-0.5">&#10003;</span>
              <span>
                <strong>Personalized audio narration</strong> — AI adapts to your
                interests, pace, and knowledge level
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-emerald-600 mt-0.5">&#10003;</span>
              <span>
                <strong>10+ languages</strong> — Listen in English, Spanish,
                French, German, Hebrew, and more
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-emerald-600 mt-0.5">&#10003;</span>
              <span>
                <strong>Works offline</strong> — Download your tour before
                arriving, no WiFi needed
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-emerald-600 mt-0.5">&#10003;</span>
              <span>
                <strong>Ask questions</strong> — Curious about a painting? Ask
                and get answers grounded in real museum data
              </span>
            </li>
          </ul>
        </section>

        {/* CTA */}
        <div className="bg-gradient-to-br from-stone-900 to-stone-800 rounded-2xl p-6 text-center">
          <h2 className="font-serif text-2xl text-white mb-2">
            Ready to explore {museum.name}?
          </h2>
          <p className="text-stone-300 mb-4">
            Put on headphones, tap start, and let us guide you.
          </p>
          <Link
            href={`/start?museum=${slug}`}
            className="inline-flex items-center gap-2 bg-white text-stone-900 px-6 py-3 rounded-full font-medium hover:bg-stone-100 transition-colors"
          >
            Start Free Tour
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>

        {/* Official website link */}
        {museum.officialWebsite && (
          <footer className="mt-8 text-center text-sm text-stone-500">
            <a
              href={museum.officialWebsite}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-stone-700 underline"
            >
              Visit {museum.name} official website &rarr;
            </a>
          </footer>
        )}
      </article>
    </>
  );
}

// =============================================================================
// DATA RESOLUTION
// =============================================================================

interface ResolvedMuseum {
  name: string;
  city: string;
  country: string;
  address?: string;
  description?: string;
  imageUrl?: string;
  officialWebsite?: string;
  galleryCount?: number;
  objectCount?: number;
}

async function resolveMuseum(slug: string): Promise<ResolvedMuseum | null> {
  // Try database first
  try {
    const { prisma } = await import("@/lib/db");
    const dbMuseum = await prisma.museum.findUnique({
      where: { externalId: slug },
      select: {
        name: true,
        city: true,
        country: true,
        address: true,
        officialWebsite: true,
        galleryCount: true,
        objectCount: true,
      },
    });

    if (dbMuseum) {
      return {
        name: dbMuseum.name,
        city: dbMuseum.city,
        country: dbMuseum.country || "",
        address: dbMuseum.address || undefined,
        officialWebsite: dbMuseum.officialWebsite || undefined,
        galleryCount: dbMuseum.galleryCount,
        objectCount: dbMuseum.objectCount,
      };
    }
  } catch {
    // Database not available — fall through to static data
  }

  // Fall back to world museums static list
  const staticMuseum = WORLD_MUSEUMS.find((m) => m.id === slug);
  if (!staticMuseum) return null;

  return {
    name: staticMuseum.name,
    city: staticMuseum.city,
    country: staticMuseum.country || "",
    address: staticMuseum.address,
    description: `Discover ${staticMuseum.name} with personalized AI audio tours. Explore galleries, learn about artworks, and ask questions as you walk through ${staticMuseum.city}'s renowned cultural institution.`,
  };
}
