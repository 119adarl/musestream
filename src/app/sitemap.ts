/**
 * =============================================================================
 * DYNAMIC SITEMAP — /sitemap.xml
 * =============================================================================
 *
 * Auto-generates sitemap entries for:
 * 1. Static pages (home, start, quick-start)
 * 2. Museum profile pages (/museums/[slug])
 * 3. City landing pages (/[city]-museum-tours)
 * 4. Blog posts (/blog/[slug])
 *
 * Regenerated at build time and via ISR (revalidate every 12 hours).
 * =============================================================================
 */

import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/config";
import { cityToSlug } from "@/lib/seo/config";
import { WORLD_MUSEUMS } from "@/lib/providers/world-museums";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  const now = new Date().toISOString();

  // ── 1. Static pages ─────────────────────────────────────
  const staticPages = [
    { path: "/", changeFrequency: "weekly" as const, priority: 1.0 },
    { path: "/start", changeFrequency: "weekly" as const, priority: 0.9 },
    { path: "/quick", changeFrequency: "monthly" as const, priority: 0.7 },
    { path: "/blog", changeFrequency: "weekly" as const, priority: 0.8 },
  ];

  for (const page of staticPages) {
    entries.push({
      url: `${SITE_URL}${page.path}`,
      lastModified: now,
      changeFrequency: page.changeFrequency,
      priority: page.priority,
    });
  }

  // ── 2. Museum profile pages ─────────────────────────────
  // From world museums database
  const museumSlugs = new Set<string>();
  for (const museum of WORLD_MUSEUMS) {
    museumSlugs.add(museum.id);
  }

  // Also fetch from database if available
  try {
    const { prisma } = await import("@/lib/db");
    const dbMuseums = await prisma.museum.findMany({
      select: { externalId: true, updatedAt: true },
    });
    for (const m of dbMuseums) {
      museumSlugs.add(m.externalId);
    }
  } catch {
    // Database not available — use static list only
  }

  for (const slug of museumSlugs) {
    entries.push({
      url: `${SITE_URL}/museums/${slug}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }

  // ── 3. City landing pages ───────────────────────────────
  const cities = new Set<string>();
  for (const museum of WORLD_MUSEUMS) {
    cities.add(museum.city);
  }

  for (const city of cities) {
    const slug = cityToSlug(city);
    entries.push({
      url: `${SITE_URL}/${slug}-museum-tours`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    });
  }

  // ── 4. Blog posts ──────────────────────────────────────
  try {
    const { prisma } = await import("@/lib/db");
    const posts = await prisma.blogPost.findMany({
      where: { status: "published" },
      select: { slug: true, updatedAt: true },
    });
    for (const post of posts) {
      entries.push({
        url: `${SITE_URL}/blog/${post.slug}`,
        lastModified: post.updatedAt.toISOString(),
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }
  } catch {
    // Blog table not available yet
  }

  return entries;
}
