/**
 * =============================================================================
 * BLOG INDEX — /blog
 * =============================================================================
 *
 * Lists all published blog posts for content marketing and SEO.
 * ISR with 1-hour revalidation.
 *
 * =============================================================================
 */

import type { Metadata } from "next";
import Link from "next/link";
import { buildMetadata, blogPostPath } from "@/lib/seo/config";
import { breadcrumbSchema } from "@/lib/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";

export const revalidate = 3600; // 1 hour

export const metadata: Metadata = buildMetadata({
  title: "Blog — Museum Guides, Tips & Hidden Gems",
  description:
    "Expert guides, insider tips, and hidden gems for museum visitors. Discover the best exhibits, plan your visit, and learn about art and culture.",
  path: "/blog",
});

// =============================================================================
// DATA
// =============================================================================

interface BlogPostPreview {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  coverImageUrl: string | null;
  authorName: string;
  publishedAt: string;
  category: string | null;
  tags: string[];
}

async function getBlogPosts(): Promise<BlogPostPreview[]> {
  try {
    const { prisma } = await import("@/lib/db");
    const posts = await prisma.blogPost.findMany({
      where: { status: "published" },
      orderBy: { publishedAt: "desc" },
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        coverImageUrl: true,
        authorName: true,
        publishedAt: true,
        category: true,
        tags: true,
      },
      take: 50,
    });

    return posts.map((p) => ({
      ...p,
      publishedAt: p.publishedAt?.toISOString() || "",
      tags: Array.isArray(p.tags) ? (p.tags as string[]) : [],
    }));
  } catch {
    return [];
  }
}

// =============================================================================
// PAGE
// =============================================================================

export default async function BlogIndexPage() {
  const posts = await getBlogPosts();

  const structuredData = breadcrumbSchema([
    { name: "Home", path: "/" },
    { name: "Blog", path: "/blog" },
  ]);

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
              Blog
            </li>
          </ol>
        </nav>

        <header className="mb-10">
          <h1 className="font-serif text-3xl md:text-4xl text-stone-900 mb-3">
            Museum Guides & Tips
          </h1>
          <p className="text-lg text-stone-600">
            Expert guides, insider tips, and hidden gems for your next museum
            visit.
          </p>
        </header>

        {posts.length === 0 ? (
          <div className="text-center py-16 text-stone-500">
            <p className="text-lg mb-2">Coming soon</p>
            <p className="text-sm">
              Our first articles are being crafted by museum enthusiasts.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {posts.map((post) => (
              <Link
                key={post.id}
                href={blogPostPath(post.slug)}
                className="block bg-stone-50 hover:bg-stone-100 rounded-xl p-5 transition-colors group"
              >
                <div className="flex gap-4">
                  {post.coverImageUrl && (
                    <div className="w-24 h-24 rounded-lg bg-stone-200 flex-shrink-0 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={post.coverImageUrl}
                        alt=""
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    {post.category && (
                      <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        {post.category}
                      </span>
                    )}
                    <h2 className="font-medium text-stone-900 mt-1 group-hover:text-stone-700">
                      {post.title}
                    </h2>
                    <p className="text-sm text-stone-500 mt-1 line-clamp-2">
                      {post.excerpt}
                    </p>
                    <div className="flex items-center gap-2 mt-2 text-xs text-stone-400">
                      <span>{post.authorName}</span>
                      <span>&middot;</span>
                      <time dateTime={post.publishedAt}>
                        {new Date(post.publishedAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </time>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </article>
    </>
  );
}
