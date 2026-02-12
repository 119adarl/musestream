/**
 * =============================================================================
 * BLOG MARKDOWN PIPELINE — remark/rehype + sanitization
 * =============================================================================
 *
 * Converts Markdown → sanitized HTML using the unified ecosystem:
 *
 *   markdown string
 *     → remark-parse       (Markdown AST)
 *     → remark-rehype      (HTML AST)
 *     → rehype-sanitize    (strip scripts, event handlers, dangerous attrs)
 *     → rehype-stringify   (HTML string)
 *
 * Preserves: headings, paragraphs, bold/italic, links, lists, code blocks,
 *            blockquotes, images, horizontal rules, tables.
 *
 * Strips:    <script>, <style>, <iframe>, <object>, <embed>, <form>,
 *            on* event handlers, javascript: URIs, data: URIs (except images),
 *            arbitrary HTML attributes.
 *
 * The sanitization schema is based on rehype-sanitize's defaultSchema
 * (GitHub-flavored allowlist) with a tighter link protocol list.
 *
 * This module is a pure function with no side effects and can be imported
 * from both server components and test files.
 * =============================================================================
 */

import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import type { Schema } from "hast-util-sanitize";

// =============================================================================
// SANITIZATION SCHEMA
// =============================================================================

/**
 * Custom sanitization schema based on defaultSchema with tighter rules:
 * - Only allow http/https/mailto protocols on links (no javascript:, data:, vbscript:)
 * - Add rel="noopener noreferrer" to all links
 * - Strip class/style attributes (we use Tailwind prose classes on the container)
 */
export const blogSanitizeSchema: Schema = {
  ...defaultSchema,

  // Allowed tag names — inherit from default (h1-h6, p, a, ul, ol, li, pre,
  // code, strong, em, blockquote, img, table, etc.) but explicitly exclude
  // dangerous tags that the default already blocks:
  tagNames: (defaultSchema.tagNames ?? []).filter(
    (tag) => !["input", "source", "picture"].includes(tag),
  ),

  attributes: {
    ...defaultSchema.attributes,

    // Links: only href (protocol-restricted) + rel
    a: ["href"],

    // Images: only src (protocol-restricted), alt, title, width, height
    img: ["src", "alt", "title", "width", "height", "loading"],

    // Code blocks: allow className for syntax highlighting (e.g. language-js)
    code: [["className", /^language-/]],

    // Global: strip everything except dir and lang (no style, no class, no id)
    "*": [],
  },

  // Protocol restrictions
  protocols: {
    href: ["http", "https", "mailto"],
    src: ["http", "https"],
  },

  // Strip all event handler attributes (on*)
  strip: ["script", "style", "textarea", "noscript"],

  // Required attributes on links for security
  required: {
    a: { rel: "noopener noreferrer" },
  },
};

// =============================================================================
// PIPELINE
// =============================================================================

/**
 * Build the unified pipeline (reusable, stateless).
 * Each call to .process() is independent.
 */
const pipeline = unified()
  .use(remarkParse)
  .use(remarkRehype, { allowDangerousHtml: false })
  .use(rehypeSanitize, blogSanitizeSchema)
  .use(rehypeStringify);

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Render Markdown to sanitized HTML.
 *
 * - Safe to use with dangerouslySetInnerHTML
 * - All script tags, event handlers, and dangerous protocols are stripped
 * - Preserves headings, paragraphs, bold, italic, links, lists, code blocks,
 *   blockquotes, images, horizontal rules, and tables
 *
 * @param markdown — Raw markdown string (user/admin-authored content)
 * @returns Sanitized HTML string
 */
export async function renderMarkdown(markdown: string): Promise<string> {
  if (!markdown || markdown.trim().length === 0) {
    return "";
  }

  const result = await pipeline.process(markdown);
  return String(result);
}

/**
 * Synchronous version using processSync.
 * Prefer the async version in production; this is useful for tests
 * and contexts where await is inconvenient.
 */
export function renderMarkdownSync(markdown: string): string {
  if (!markdown || markdown.trim().length === 0) {
    return "";
  }

  const result = pipeline.processSync(markdown);
  return String(result);
}
