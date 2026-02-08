/**
 * =============================================================================
 * GLOBAL LOADING STATE
 * =============================================================================
 *
 * Shown by Next.js during route transitions and Suspense boundaries.
 * Feels alive and warm — not a dead spinner.
 */

export default function Loading() {
  return (
    <div className="min-h-dvh bg-background flex flex-col items-center justify-center px-6 safe-area-top safe-area-bottom">
      {/* Gentle breathing dot */}
      <div className="relative flex items-center justify-center mb-8">
        <span className="absolute w-16 h-16 rounded-full bg-[var(--terracotta)]/10 animate-ping-slow" />
        <span className="relative w-10 h-10 rounded-full bg-[var(--terracotta)]/20 flex items-center justify-center">
          <span className="w-4 h-4 rounded-full bg-[var(--terracotta)] animate-pulse" />
        </span>
      </div>

      {/* Calm phrase */}
      <p className="text-base text-muted-foreground text-center animate-fade-in">
        One moment&hellip;
      </p>
    </div>
  );
}
