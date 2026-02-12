/**
 * =============================================================================
 * BLOG POST PAGE — /blog/[slug]
 * =============================================================================
 *
 * Individual blog post with full SEO:
 * - Dynamic metadata (OG, Twitter)
 * - BlogPosting JSON-LD
 * - Breadcrumbs
 * - ISR (4-hour revalidation)
 *
 * =============================================================================
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { buildMetadata, blogPostPath } from "@/lib/seo/config";
import { blogPostingSchema, breadcrumbSchema } from "@/lib/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";

export const revalidate = 14400; // 4 hours

// =============================================================================
// TYPES
// =============================================================================

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  coverImageUrl: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  authorName: string;
  authorBio: string | null;
  publishedAt: string;
  updatedAt: string;
  category: string | null;
  tags: string[];
}

// =============================================================================
// DATA
// =============================================================================

async function getBlogPost(slug: string): Promise<BlogPost | null> {
  try {
    const { prisma } = await import("@/lib/db");
    const post = await prisma.blogPost.findUnique({
      where: { slug },
    });

    if (!post || post.status !== "published") return null;

    return {
      id: post.id,
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      body: post.body,
      coverImageUrl: post.coverImageUrl,
      metaTitle: post.metaTitle,
      metaDescription: post.metaDescription,
      authorName: post.authorName,
      authorBio: post.authorBio,
      publishedAt: post.publishedAt?.toISOString() || post.createdAt.toISOString(),
      updatedAt: post.updatedAt.toISOString(),
      category: post.category,
      tags: Array.isArray(post.tags) ? (post.tags as string[]) : [],
    };
  } catch {
    return null;
  }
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
  const post = await getBlogPost(slug);
  if (!post) return buildMetadata({ title: "Post Not Found", noIndex: true });

  return buildMetadata({
    title: post.metaTitle || post.title,
    description: post.metaDescription || post.excerpt,
    path: blogPostPath(slug),
    ogImage: post.coverImageUrl || undefined,
  });
}

// =============================================================================
// PAGE
// =============================================================================

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  if (!post) notFound();

  const structuredData = [
    blogPostingSchema({
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      author: post.authorName,
      publishedAt: post.publishedAt,
      updatedAt: post.updatedAt,
      imageUrl: post.coverImageUrl || undefined,
      tags: post.tags,
    }),
    breadcrumbSchema([
      { name: "Home", path: "/" },
      { name: "Blog", path: "/blog" },
      { name: post.title, path: blogPostPath(slug) },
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
            <li>
              <Link
                href="/blog"
                className="hover:text-stone-800 transition-colors"
              >
                Blog
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li className="text-stone-800 font-medium truncate max-w-[200px]" aria-current="page">
              {post.title}
            </li>
          </ol>
        </nav>

        {/* Header */}
        <header className="mb-8">
          {post.category && (
            <span className="inline-block text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full mb-3">
              {post.category}
            </span>
          )}
          <h1 className="font-serif text-3xl md:text-4xl text-stone-900 mb-4">
            {post.title}
          </h1>
          <div className="flex items-center gap-3 text-sm text-stone-500">
            <span className="font-medium text-stone-700">
              {post.authorName}
            </span>
            <span>&middot;</span>
            <time dateTime={post.publishedAt}>
              {new Date(post.publishedAt).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </time>
          </div>
        </header>

        {/* Cover image */}
        {post.coverImageUrl && (
          <div className="rounded-xl overflow-hidden mb-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.coverImageUrl}
              alt={post.title}
              className="w-full h-auto"
              loading="eager"
            />
          </div>
        )}

        {/* Body (rendered as markdown-safe HTML) */}
        <div
          className="prose prose-stone prose-lg max-w-none"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(post.body) }}
        />

        {/* Tags */}
        {post.tags.length > 0 && (
          <div className="mt-8 pt-6 border-t border-stone-200">
            <div className="flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="text-xs font-medium text-stone-600 bg-stone-100 px-2.5 py-1 rounded-full"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Author bio */}
        {post.authorBio && (
          <div className="mt-8 p-5 bg-stone-50 rounded-xl">
            <p className="text-sm font-medium text-stone-900 mb-1">
              About {post.authorName}
            </p>
            <p className="text-sm text-stone-600">{post.authorBio}</p>
          </div>
        )}

        {/* CTA */}
        <div className="mt-10 bg-gradient-to-br from-stone-900 to-stone-800 rounded-2xl p-6 text-center">
          <h2 className="font-serif text-xl text-white mb-2">
            Ready to explore?
          </h2>
          <p className="text-stone-300 mb-4 text-sm">
            Start a free AI audio tour at any museum.
          </p>
          <Link
            href="/start"
            className="inline-flex items-center gap-2 bg-white text-stone-900 px-5 py-2.5 rounded-full text-sm font-medium hover:bg-stone-100 transition-colors"
          >
            Start Free Tour
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      </article>
    </>
  );
}

// =============================================================================
// SIMPLE MARKDOWN RENDERER
// =============================================================================

/**
 * Minimal Markdown → HTML renderer.
 * Handles: headers, paragraphs, bold, italic, links, lists, code blocks.
 * For production, replace with remark/rehype pipeline.
 */
function renderMarkdown(markdown: string): string {
  return markdown
    // Code blocks
    .replace(/```(\w+)?\n([\s\S]*?)```/g, "<pre><code>$2</code></pre>")
    // Headings
    .replace(/^### (.+)$/gm, "<h3>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    // Bold & italic
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    // Links
    .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" rel="noopener">$1</a>')
    // Unordered lists
    .replace(/^- (.+)$/gm, "<li>$1</li>")
    .replace(/(<li>.*<\/li>\n?)+/g, "<ul>$&</ul>")
    // Paragraphs
    .replace(/^(?!<[hupol])(.*\S.*)$/gm, "<p>$1</p>")
    // Line breaks
    .replace(/\n\n/g, "");
}
