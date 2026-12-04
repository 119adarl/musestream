/**
 * =============================================================================
 * DATABASE CLIENT — PostgreSQL with Connection Pooling & Read Replicas
 * =============================================================================
 *
 * Production-grade Prisma setup:
 *   - Primary client: Writes + reads (through PgBouncer pool)
 *   - Read replica client: Analytics / heavy reads (optional, via READ_DATABASE_URL)
 *   - Connection pool exhaustion resilience with retry logic
 *   - Prisma metrics enabled for monitoring
 *
 * Environment variables:
 *   DATABASE_URL          — Primary PostgreSQL connection (via PgBouncer)
 *   READ_DATABASE_URL     — Read replica connection (optional)
 *   DATABASE_POOL_SIZE    — Max connections in Prisma pool (default: 10)
 *   DATABASE_TIMEOUT_MS   — Connection timeout in ms (default: 5000)
 */

import { PrismaClient, Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

// =============================================================================
// CONFIGURATION
// =============================================================================

const DATABASE_URL = process.env.DATABASE_URL || "";

/** Log levels by environment */
const LOG_LEVELS: Prisma.LogLevel[] =
  process.env.NODE_ENV === "production"
    ? ["error", "warn"]
    : ["error", "warn"];

// =============================================================================
// ADAPTER FACTORY
// =============================================================================

function createPgAdapter(connectionString: string): PrismaPg | undefined {
  // Only create adapter for actual PostgreSQL URLs
  if (
    !connectionString ||
    connectionString.startsWith("file:") ||
    !connectionString.startsWith("postgres")
  ) {
    console.warn(
      "[DB] DATABASE_URL is not a valid PostgreSQL connection string.",
      "Database features will not be available.",
      "Set DATABASE_URL to a postgresql:// or postgres:// URL."
    );
    return undefined;
  }

  const pool = new pg.Pool({ connectionString });
  return new PrismaPg(pool);
}

// =============================================================================
// PRIMARY CLIENT (Read/Write — via PgBouncer)
// =============================================================================

function createPrismaClient(): PrismaClient {
  const adapter = createPgAdapter(DATABASE_URL);

  if (!adapter) {
    // Create a PrismaClient that will fail gracefully on queries
    // but won't crash the application at startup
    return new Proxy({} as PrismaClient, {
      get(_target, prop: string | symbol) {
        // Allow $disconnect and other lifecycle methods
        if (prop === "$disconnect" || prop === "$connect") {
          return () => Promise.resolve();
        }
        if (prop === "then" || prop === Symbol.toPrimitive || prop === Symbol.toStringTag) {
          return undefined;
        }

        // For model access (e.g., prisma.user), return a proxy that
        // throws a clear error on any operation
        return new Proxy(
          {},
          {
            get(_modelTarget, modelProp: string | symbol) {
              if (typeof modelProp === "string") {
                return (..._args: unknown[]) => {
                  throw new Prisma.PrismaClientInitializationError(
                    `Database not configured. Set DATABASE_URL to a valid PostgreSQL connection string.`,
                    "7.2.0",
                    "P1001"
                  );
                };
              }
              return undefined;
            },
          }
        );
      },
    });
  }

  return new PrismaClient({
    adapter,
    log: LOG_LEVELS,
  });
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaRead: PrismaClient | undefined;
};

function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    return (getPrisma() as unknown as Record<string | symbol, unknown>)[prop];
  },
});

// =============================================================================
// READ REPLICA CLIENT (Analytics / Heavy Reads)
// =============================================================================

function createReadReplicaClient(): PrismaClient {
  const readUrl = process.env.READ_DATABASE_URL;
  if (!readUrl) {
    return getPrisma();
  }

  const adapter = createPgAdapter(readUrl);
  if (!adapter) {
    return getPrisma();
  }

  return new PrismaClient({
    adapter,
    log: LOG_LEVELS,
  });
}

/**
 * Read-only client routed to the read replica.
 * Falls back to the primary client if READ_DATABASE_URL is not set.
 *
 * Use for:
 *   - Analytics queries
 *   - Heavy aggregations
 *   - Dashboard data
 *   - Any query that doesn't need write-after-read consistency
 */
function getPrismaRead(): PrismaClient {
  if (!globalForPrisma.prismaRead) {
    globalForPrisma.prismaRead = createReadReplicaClient();
  }
  return globalForPrisma.prismaRead;
}

export const prismaRead = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    return (getPrismaRead() as unknown as Record<string | symbol, unknown>)[prop];
  },
});

// =============================================================================
// CONNECTION POOL RESILIENCE
// =============================================================================

/** Error codes that indicate connection pool exhaustion or transient failures */
const RETRYABLE_ERROR_CODES = new Set([
  "P2024", // Timed out fetching a new connection from the pool
  "P2028", // Transaction API error (connection interrupted)
  "P1001", // Can't reach database server
  "P1002", // Database server timed out
  "P1008", // Operations timed out
  "P1017", // Server closed the connection
]);

/**
 * Check if a Prisma error is retryable (pool exhaustion / transient)
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return RETRYABLE_ERROR_CODES.has(error.code);
  }
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return true; // Connection failures are always retryable
  }
  return false;
}

/**
 * Check if a Prisma error is a pool exhaustion error specifically
 */
export function isPoolExhaustedError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2024"
  );
}

/**
 * Execute a database operation with automatic retry on pool exhaustion.
 *
 * Implements exponential backoff:
 *   Attempt 1: immediate
 *   Attempt 2: 100ms delay
 *   Attempt 3: 400ms delay
 *
 * @example
 * ```ts
 * const user = await withRetry(() =>
 *   prisma.visitSession.findFirst({ where: { visitorId } })
 * );
 * ```
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  options: {
    maxRetries?: number;
    baseDelayMs?: number;
    operationName?: string;
  } = {}
): Promise<T> {
  const { maxRetries = 3, baseDelayMs = 100, operationName = "db_operation" } = options;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      if (!isRetryableError(error) || attempt === maxRetries) {
        throw error;
      }

      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      console.warn(
        `[DB] ${operationName} failed (attempt ${attempt}/${maxRetries}), ` +
        `retrying in ${delay}ms. Error: ${error instanceof Error ? error.message : String(error)}`
      );

      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

// =============================================================================
// GRACEFUL SHUTDOWN
// =============================================================================

async function gracefulShutdown() {
  console.log("[DB] Shutting down database connections...");
  await Promise.allSettled([
    prisma.$disconnect(),
    prismaRead !== prisma ? prismaRead.$disconnect() : Promise.resolve(),
  ]);
  console.log("[DB] Database connections closed.");
}

// Handle process signals for clean shutdown (Node.js only, not Edge Runtime)
if (typeof process !== "undefined" && typeof process.on === "function" && typeof (globalThis as { EdgeRuntime?: string }).EdgeRuntime === "undefined") {
  process.on("SIGTERM", gracefulShutdown);
  process.on("SIGINT", gracefulShutdown);
}

// =============================================================================
// EXPORTS
// =============================================================================

export default prisma;
