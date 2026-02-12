/**
 * =============================================================================
 * CITY LANDING PAGE — /[citySlug]-museum-tours
 * =============================================================================
 *
 * Localized SEO landing pages for each city with museums.
 * e.g., /new-york-museum-tours, /paris-museum-tours
 *
 * SEO features:
 * - ISR (revalidate every 6 hours)
 * - Schema.org FAQPage + ItemList structured data
 * - Dynamic meta tags per city
 * - Internal links to museum profiles
 * - Pre-generated for all known cities
 *
 * =============================================================================
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { buildMetadata, museumProfilePath, SITE_NAME } from "@/lib/seo/config";
import { faqSchema, localBusinessListSchema, breadcrumbSchema } from "@/lib/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import { getAllCities, getCityPageData } from "@/lib/seo/city-data";

// =============================================================================
// ISR
// =============================================================================

export const revalidate = 21600; // 6 hours

// =============================================================================
// STATIC PARAMS
// =============================================================================

export async function generateStaticParams(): Promise<{ citySlug: string }[]> {
  return getAllCities().map((c) => ({ citySlug: c.slug }));
}

// =============================================================================
// METADATA
// =============================================================================

interface PageProps {
  params: Promise<{ citySlug: string }>;
}

export async function generateMetadata(
  { params }: PageProps,
): Promise<Metadata> {
  const { citySlug } = await params;
  const data = getCityPageData(citySlug);
  if (!data) return buildMetadata({ title: "City Not Found", noIndex: true });

  return buildMetadata({
    title: data.metaTitle,
    description: data.metaDescription,
    path: `/${citySlug}`,
  });
}

// =============================================================================
// PAGE
// =============================================================================

export default async function CityLandingPage({ params }: PageProps) {
  const { citySlug } = await params;
  const data = getCityPageData(citySlug);
  if (!data) notFound();

  const structuredData = [
    faqSchema(data.faq),
    localBusinessListSchema(
      data.city,
      data.museums.map((m) => ({
        name: m.name,
        slug: m.id,
        city: m.city,
        country: m.country || "",
        address: m.address,
      })),
    ),
    breadcrumbSchema([
      { name: "Home", path: "/" },
      { name: `${data.city} Museum Tours`, path: `/${citySlug}` },
    ]),
  ];

  return (
    <>
      <JsonLd data={structuredData} />

      <article className="max-w-3xl mx-auto px-4 py-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-sm text-stone-500 mb-6">
          <ol className="flex items-center gap-1.5">
            <li>
              <Link href="/" className="hover:text-stone-800 transition-colors">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li className="text-stone-800 font-medium" aria-current="page">
              {data.city} Museum Tours
            </li>
          </ol>
        </nav>

        {/* Hero */}
        <header className="mb-10">
          <h1 className="font-serif text-3xl md:text-4xl text-stone-900 mb-3">
            {data.heading}
          </h1>
          <p className="text-lg text-stone-600 leading-relaxed">
            {data.subheading}
          </p>
        </header>

        {/* Museum list */}
        <section className="mb-10">
          <h2 className="font-serif text-xl text-stone-900 mb-5">
            {data.museums.length} Museum{data.museums.length !== 1 ? "s" : ""} in{" "}
            {data.city}
          </h2>

          <div className="space-y-4">
            {data.museums.map((museum) => (
              <Link
                key={museum.id}
                href={museumProfilePath(museum.id)}
                className="block bg-stone-50 hover:bg-stone-100 rounded-xl p-5 transition-colors group"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-stone-900 group-hover:text-stone-700">
                      {museum.name}
                    </h3>
                    {museum.address && (
                      <p className="text-sm text-stone-500 mt-1">
                        {museum.address}
                      </p>
                    )}
                    <span className="inline-block mt-2 text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                      {museum.hasLocalData
                        ? "Verified museum data"
                        : "Audio tour available"}
                    </span>
                  </div>
                  <span
                    className="text-stone-400 group-hover:text-stone-600 transition-colors"
                    aria-hidden="true"
                  >
                    &rarr;
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="mb-10">
          <h2 className="font-serif text-xl text-stone-900 mb-5">
            How {SITE_NAME} Works
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                step: "1",
                title: "Pick a Museum",
                desc: `Choose from ${data.museums.length} museums in ${data.city}`,
              },
              {
                step: "2",
                title: "Put On Headphones",
                desc: "The tour adapts to your pace and interests",
              },
              {
                step: "3",
                title: "Start Walking",
                desc: "AI narration guides you through each gallery",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="bg-stone-50 rounded-xl p-4 text-center"
              >
                <div className="w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center mx-auto mb-3 text-sm font-medium">
                  {item.step}
                </div>
                <h3 className="font-medium text-stone-900 mb-1">
                  {item.title}
                </h3>
                <p className="text-sm text-stone-500">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="mb-10">
          <h2 className="font-serif text-xl text-stone-900 mb-5">
            Frequently Asked Questions
          </h2>
          <div className="space-y-4">
            {data.faq.map((item, i) => (
              <details
                key={i}
                className="bg-stone-50 rounded-xl overflow-hidden group"
              >
                <summary className="px-5 py-4 cursor-pointer font-medium text-stone-900 hover:bg-stone-100 transition-colors list-none flex items-center justify-between">
                  {item.question}
                  <span className="text-stone-400 group-open:rotate-180 transition-transform ml-2">
                    &#9662;
                  </span>
                </summary>
                <div className="px-5 pb-4 text-stone-600 text-sm leading-relaxed">
                  {item.answer}
                </div>
              </details>
            ))}
          </div>
        </section>

        {/* CTA */}
        <div className="bg-gradient-to-br from-stone-900 to-stone-800 rounded-2xl p-6 text-center">
          <h2 className="font-serif text-2xl text-white mb-2">
            Explore {data.city} Museums Today
          </h2>
          <p className="text-stone-300 mb-4">
            Free AI audio tours. No download required.
          </p>
          <Link
            href="/start"
            className="inline-flex items-center gap-2 bg-white text-stone-900 px-6 py-3 rounded-full font-medium hover:bg-stone-100 transition-colors"
          >
            Start Free Tour
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      </article>
    </>
  );
}
