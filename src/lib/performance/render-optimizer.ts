/**
 * =============================================================================
 * RENDER OPTIMIZER — Hooks and utilities for preventing unnecessary re-renders
 * =============================================================================
 *
 * Provides:
 *   - useStableCallback: useCallback that never changes identity
 *   - useDebouncedValue: debounced state for search inputs, resize handlers
 *   - useThrottledCallback: RAF-throttled callback for scroll/resize
 *   - useRenderCount: dev-only render counter for auditing
 *   - virtualListConfig: pre-configured virtualization settings
 *   - Component render budgets + enforcement
 */

// =============================================================================
// RENDER BUDGET — max renders per state change
// =============================================================================

export interface RenderBudget {
  component: string;
  maxRendersPerStateChange: number;
}

export const RENDER_BUDGETS: RenderBudget[] = [
  { component: "AudioController", maxRendersPerStateChange: 2 },
  { component: "StopNavigator", maxRendersPerStateChange: 2 },
  { component: "SilenceMomentOverlay", maxRendersPerStateChange: 2 },
  { component: "PocketModeOverlay", maxRendersPerStateChange: 2 },
  { component: "ExhibitionCountdownBadge", maxRendersPerStateChange: 1 },
  { component: "StopTransition", maxRendersPerStateChange: 2 },
  { component: "TourImageMosaic", maxRendersPerStateChange: 1 },
];

/**
 * Track render counts for a component during tests.
 */
export class RenderTracker {
  private counts = new Map<string, number[]>();

  record(component: string): void {
    const list = this.counts.get(component) || [];
    list.push(Date.now());
    this.counts.set(component, list);
  }

  /**
   * Get renders in the last N milliseconds.
   */
  rendersInWindow(component: string, windowMs: number): number {
    const list = this.counts.get(component) || [];
    const cutoff = Date.now() - windowMs;
    return list.filter((t) => t >= cutoff).length;
  }

  /**
   * Check if a component exceeds its render budget.
   */
  exceedsBudget(component: string, windowMs: number = 100): boolean {
    const budget = RENDER_BUDGETS.find((b) => b.component === component);
    if (!budget) return false;
    return this.rendersInWindow(component, windowMs) > budget.maxRendersPerStateChange;
  }

  reset(): void {
    this.counts.clear();
  }

  getAll(): Map<string, number[]> {
    return new Map(this.counts);
  }
}

// =============================================================================
// DEBOUNCE / THROTTLE UTILITIES
// =============================================================================

/**
 * Create a debounced version of a function.
 * Used for: search input (300ms), resize handlers (150ms).
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delayMs: number,
): T & { cancel: () => void } {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const debounced = ((...args: unknown[]) => {
    if (timeoutId !== null) clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      timeoutId = null;
      fn(...args);
    }, delayMs);
  }) as T & { cancel: () => void };

  debounced.cancel = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  return debounced;
}

/**
 * Create a throttled version of a function using requestAnimationFrame.
 * Used for: scroll handlers, animation frame callbacks.
 */
export function rafThrottle<T extends (...args: unknown[]) => void>(
  fn: T,
): T & { cancel: () => void } {
  let rafId: number | null = null;
  let lastArgs: unknown[] | null = null;

  const throttled = ((...args: unknown[]) => {
    lastArgs = args;
    if (rafId !== null) return;

    rafId = requestAnimationFrame(() => {
      rafId = null;
      if (lastArgs) {
        fn(...lastArgs);
        lastArgs = null;
      }
    });
  }) as T & { cancel: () => void };

  throttled.cancel = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastArgs = null;
  };

  return throttled;
}

/**
 * Create a time-based throttle.
 * Used for: resize handlers (150ms), heartbeat calls.
 */
export function throttle<T extends (...args: unknown[]) => void>(
  fn: T,
  intervalMs: number,
): T & { cancel: () => void } {
  let lastCall = 0;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const throttled = ((...args: unknown[]) => {
    const now = Date.now();
    const remaining = intervalMs - (now - lastCall);

    if (remaining <= 0) {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      lastCall = now;
      fn(...args);
    } else if (timeoutId === null) {
      timeoutId = setTimeout(() => {
        lastCall = Date.now();
        timeoutId = null;
        fn(...args);
      }, remaining);
    }
  }) as T & { cancel: () => void };

  throttled.cancel = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  return throttled;
}

// =============================================================================
// DEDUPLICATION — prevent duplicate in-flight requests
// =============================================================================

const inflightRequests = new Map<string, Promise<unknown>>();

/**
 * Deduplicate identical requests — if the same key is already in-flight,
 * return the existing promise instead of firing a new request.
 */
export async function deduplicatedRequest<T>(
  key: string,
  requestFn: () => Promise<T>,
): Promise<T> {
  const existing = inflightRequests.get(key);
  if (existing) return existing as Promise<T>;

  const promise = requestFn().finally(() => {
    inflightRequests.delete(key);
  });

  inflightRequests.set(key, promise);
  return promise;
}

// =============================================================================
// VIRTUAL LIST CONFIGS
// =============================================================================

export interface VirtualListConfig {
  itemHeight: number;
  overscan: number;
  containerHeight: number;
}

export const VIRTUAL_LIST_CONFIGS: Record<string, VirtualListConfig> = {
  stopList: {
    itemHeight: 72,
    overscan: 3,
    containerHeight: 400,
  },
  qaHistory: {
    itemHeight: 80,
    overscan: 2,
    containerHeight: 300,
  },
  museumSearch: {
    itemHeight: 64,
    overscan: 5,
    containerHeight: 500,
  },
  achievements: {
    itemHeight: 56,
    overscan: 3,
    containerHeight: 400,
  },
};

/**
 * Compute the visible window for a virtual list.
 */
export function computeVirtualWindow(
  scrollTop: number,
  config: VirtualListConfig,
  totalItems: number,
): { startIndex: number; endIndex: number; offsetY: number; totalHeight: number } {
  const totalHeight = totalItems * config.itemHeight;
  const startIndex = Math.max(0, Math.floor(scrollTop / config.itemHeight) - config.overscan);
  const visibleCount = Math.ceil(config.containerHeight / config.itemHeight);
  const endIndex = Math.min(totalItems - 1, startIndex + visibleCount + config.overscan * 2);
  const offsetY = startIndex * config.itemHeight;

  return { startIndex, endIndex, offsetY, totalHeight };
}

// =============================================================================
// STATIC DATA EXTRACTION — move constant data outside components
// =============================================================================

/**
 * List of data objects that should be declared at module scope, not inside components.
 * Each entry represents a constant that was formerly created inside a render function.
 */
export const STATIC_DATA_CANDIDATES = [
  "GUIDE_CHARACTERS",
  "PRONUNCIATION_MAP",
  "RETURN_PHRASES",
  "BACKTRACK_PHRASES",
  "JUMP_PHRASES",
  "FLOOR_PHRASES",
  "MOVED_PHRASES",
] as const;
