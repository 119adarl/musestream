/**
 * =============================================================================
 * DATABASE ERROR HANDLING
 * =============================================================================
 *
 * Centralized error handling for database operations in API routes.
 * Provides:
 *   - Connection pool exhaustion detection and user-friendly responses
 *   - Retry-wrapped database operations for API handlers
 *   - Standardized error response format
 */

import { NextResponse } from "next/server";
import { isPoolExhaustedError, isRetryableError, withRetry } from "./db";

/**
 * Standard database error response format
 */
interface DbErrorResponse {
  success: false;
  error: string;
  retryable: boolean;
  retryAfterMs?: number;
}

/**
 * Handle a database error in an API route, returning an appropriate NextResponse.
 *
 * - Pool exhaustion: 503 Service Unavailable with Retry-After header
 * - Transient errors: 503 with generic message
 * - Other errors: 500 Internal Server Error
 *
 * @example
 * ```ts
 * try {
 *   const data = await prisma.museum.findMany();
 *   return NextResponse.json({ success: true, data });
 * } catch (error) {
 *   return handleDbError(error, "fetch museums");
 * }
 * ```
 */
export function handleDbError(
  error: unknown,
  operation: string
): NextResponse<DbErrorResponse> {
  // Pool exhaustion — server is overloaded
  if (isPoolExhaustedError(error)) {
    console.error(
      `[DB] Pool exhausted during "${operation}":`,
      error instanceof Error ? error.message : String(error)
    );

    return NextResponse.json(
      {
        success: false,
        error:
          "The service is experiencing high demand. Please try again in a few seconds.",
        retryable: true,
        retryAfterMs: 2000,
      },
      {
        status: 503,
        headers: {
          "Retry-After": "2",
          "X-Retry-Reason": "pool-exhaustion",
        },
      }
    );
  }

  // Other transient/retryable errors (connection lost, timeout)
  if (isRetryableError(error)) {
    console.error(
      `[DB] Transient error during "${operation}":`,
      error instanceof Error ? error.message : String(error)
    );

    return NextResponse.json(
      {
        success: false,
        error:
          "A temporary database issue occurred. Please try again.",
        retryable: true,
        retryAfterMs: 1000,
      },
      {
        status: 503,
        headers: {
          "Retry-After": "1",
          "X-Retry-Reason": "transient-error",
        },
      }
    );
  }

  // Non-retryable database errors
  console.error(
    `[DB] Error during "${operation}":`,
    error instanceof Error ? error.message : String(error)
  );

  return NextResponse.json(
    {
      success: false,
      error: `Failed to ${operation}`,
      retryable: false,
    },
    { status: 500 }
  );
}

/**
 * Execute a database operation with retry and return an error response on failure.
 * Combines withRetry + handleDbError into a single helper.
 *
 * @returns [data, null] on success, [null, NextResponse] on failure
 *
 * @example
 * ```ts
 * const [session, errorResponse] = await dbOperation(
 *   () => prisma.visitSession.findFirst({ where: { visitorId } }),
 *   "fetch session"
 * );
 * if (errorResponse) return errorResponse;
 * // session is typed correctly here
 * ```
 */
export async function dbOperation<T>(
  operation: () => Promise<T>,
  operationName: string
): Promise<[T, null] | [null, NextResponse<DbErrorResponse>]> {
  try {
    const result = await withRetry(operation, { operationName });
    return [result, null];
  } catch (error) {
    return [null, handleDbError(error, operationName)];
  }
}
