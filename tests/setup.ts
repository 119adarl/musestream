/**
 * =============================================================================
 * VITEST GLOBAL SETUP
 * =============================================================================
 *
 * Mocks modules that require external infrastructure (database, etc.) so that
 * unit tests can run without a live Postgres connection.
 *
 * Tests that actually need a database should go in tests/e2e/ and run in the
 * separate CI job with longer timeouts and real infrastructure.
 */

import { vi } from "vitest";

// Mock the Prisma client — the "client" engine in Prisma 7 requires a real
// adapter/connection at construction time. Unit tests don't need a database.
vi.mock("@/lib/db", () => ({
  prisma: new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === "then") return undefined; // Not a Promise
        return new Proxy(() => {}, {
          get: () => vi.fn().mockResolvedValue(null),
          apply: () => Promise.resolve(null),
        });
      },
    },
  ),
  prismaRead: new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === "then") return undefined;
        return new Proxy(() => {}, {
          get: () => vi.fn().mockResolvedValue(null),
          apply: () => Promise.resolve(null),
        });
      },
    },
  ),
}));
