/**
 * =============================================================================
 * 404 — NOT FOUND
 * =============================================================================
 *
 * Shown when a visitor navigates to a page that doesn't exist.
 * Calm, helpful, museum-themed.
 */

import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-dvh bg-background flex flex-col items-center justify-center px-6 py-12 safe-area-top safe-area-bottom">
      <div className="w-full max-w-sm mx-auto text-center">
        {/* Emoji */}
        <span className="text-5xl block mb-6" role="img" aria-hidden="true">
          🏛️
        </span>

        {/* Heading */}
        <h1 className="font-serif text-2xl text-foreground leading-tight">
          This page doesn&rsquo;t exist
        </h1>

        {/* Body */}
        <p className="mt-3 text-base text-muted-foreground leading-relaxed">
          Looks like you wandered off the path. No worries &mdash; let&rsquo;s
          get you back.
        </p>

        {/* Steps */}
        <ol className="mt-6 text-left space-y-2 text-sm text-muted-foreground">
          <li className="flex items-start gap-3">
            <span className="shrink-0 w-6 h-6 rounded-full bg-[var(--terracotta)]/10 text-[var(--terracotta)] text-xs font-bold flex items-center justify-center mt-0.5">
              1
            </span>
            <span className="leading-relaxed">
              Head back to the start to pick a museum.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="shrink-0 w-6 h-6 rounded-full bg-[var(--terracotta)]/10 text-[var(--terracotta)] text-xs font-bold flex items-center justify-center mt-0.5">
              2
            </span>
            <span className="leading-relaxed">
              If you had a tour in progress, it&rsquo;s still saved.
            </span>
          </li>
        </ol>

        {/* Action */}
        <Link
          href="/"
          className="mt-8 inline-flex items-center justify-center w-full h-14 text-base font-medium rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white transition-colors"
        >
          Back to start
        </Link>
      </div>
    </div>
  );
}
