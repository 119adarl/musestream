/**
 * =============================================================================
 * ANONYMOUS → AUTHENTICATED MIGRATION
 * =============================================================================
 *
 * When an anonymous visitor (localStorage visitorId) creates an account or
 * signs in, we migrate their existing data:
 *
 *   1. VisitSessions — link to authenticated userId
 *   2. VisitBehavior — link to authenticated userId
 *   3. VisitorPreferences — merge into authenticated profile
 *
 * The anonymous visitorId is stored on the User record (anonymousId field)
 * so future lookups can resolve both identifiers.
 *
 * Migration is idempotent: running it twice for the same user is safe.
 */

import { prisma } from "../db";

// =============================================================================
// TYPES
// =============================================================================

export interface MigrationResult {
  /** User ID that received the data */
  userId: string;
  /** Anonymous visitor ID that was migrated */
  anonymousId: string;
  /** Number of sessions migrated */
  sessionsMigrated: number;
  /** Number of behaviors migrated */
  behaviorsMigrated: number;
  /** Whether preferences were merged */
  preferencesMerged: boolean;
  /** Whether migration was already done (idempotent) */
  alreadyMigrated: boolean;
}

// =============================================================================
// MIGRATION
// =============================================================================

/**
 * Migrate anonymous visitor data to an authenticated user account.
 *
 * Call this after a user signs up or links their first social account.
 * The anonymousId comes from the client's localStorage visitorId.
 */
export async function migrateAnonymousData(
  userId: string,
  anonymousId: string
): Promise<MigrationResult> {
  const result: MigrationResult = {
    userId,
    anonymousId,
    sessionsMigrated: 0,
    behaviorsMigrated: 0,
    preferencesMerged: false,
    alreadyMigrated: false,
  };

  if (!anonymousId) return result;

  // Check if already migrated
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { anonymousId: true },
  });

  if (user?.anonymousId === anonymousId) {
    result.alreadyMigrated = true;
    return result;
  }

  try {
    await prisma.$transaction(async (tx) => {
      // 1. Store the anonymous ID on the user record
      await tx.user.update({
        where: { id: userId },
        data: { anonymousId },
      });

      // 2. Migrate visit sessions
      const sessionUpdate = await tx.visitSession.updateMany({
        where: { visitorId: anonymousId, userId: null },
        data: { userId },
      });
      result.sessionsMigrated = sessionUpdate.count;

      // 3. Migrate behaviors (via visitorId field)
      const behaviorUpdate = await tx.visitBehavior.updateMany({
        where: { visitorId: anonymousId },
        data: { visitorId: userId }, // Point to user ID going forward
      });
      result.behaviorsMigrated = behaviorUpdate.count;

      // 4. Merge visitor preferences
      const anonPrefs = await tx.visitorPreferences.findUnique({
        where: { visitorId: anonymousId },
      });

      if (anonPrefs) {
        // Check if user already has preferences
        const userPrefs = await tx.visitorPreferences.findUnique({
          where: { visitorId: userId },
        });

        if (userPrefs) {
          // Merge: combine topics and interests
          const mergedTopics = mergeJsonArrays(
            userPrefs.topics as unknown[],
            anonPrefs.topics as unknown[]
          );
          const mergedInterests = mergeJsonObjects(
            userPrefs.interests as Record<string, unknown>,
            anonPrefs.interests as Record<string, unknown>
          );

          await tx.visitorPreferences.update({
            where: { visitorId: userId },
            data: {
              topics: mergedTopics as unknown as string,
              interests: mergedInterests as unknown as string,
              preferredDuration: userPrefs.preferredDuration || anonPrefs.preferredDuration,
              preferredPacing: userPrefs.preferredPacing || anonPrefs.preferredPacing,
            },
          });
        } else {
          // No existing prefs — reassign the anonymous ones
          await tx.visitorPreferences.update({
            where: { visitorId: anonymousId },
            data: { visitorId: userId },
          });
        }

        result.preferencesMerged = true;
      }
    });

    console.log(
      `[Auth Migration] Migrated anonymous data for user ${userId}: ` +
        `${result.sessionsMigrated} sessions, ${result.behaviorsMigrated} behaviors, ` +
        `prefs=${result.preferencesMerged}`
    );
  } catch (error) {
    console.error(
      "[Auth Migration] Failed:",
      error instanceof Error ? error.message : error
    );
    // Don't throw — migration failure shouldn't block login
  }

  return result;
}

// =============================================================================
// MERGE HELPERS
// =============================================================================

function mergeJsonArrays(a: unknown[], b: unknown[]): unknown[] {
  if (!Array.isArray(a)) a = [];
  if (!Array.isArray(b)) b = [];

  // Deduplicate by converting to strings
  const set = new Set([...a.map(String), ...b.map(String)]);
  return Array.from(set);
}

function mergeJsonObjects(
  a: Record<string, unknown>,
  b: Record<string, unknown>
): Record<string, unknown> {
  if (typeof a !== "object" || a === null) a = {};
  if (typeof b !== "object" || b === null) b = {};
  return { ...b, ...a }; // a takes precedence over b
}

// =============================================================================
// QUERY HELPERS
// =============================================================================

/**
 * Resolve a visitor identity to either a userId or anonymousId.
 * For use in API routes that need to support both auth states.
 *
 * Priority: authenticated userId > anonymous visitorId header
 */
export async function resolveVisitorIdentity(
  userId: string | null | undefined,
  anonymousVisitorId: string | null | undefined
): Promise<{ visitorId: string; isAuthenticated: boolean }> {
  if (userId) {
    return { visitorId: userId, isAuthenticated: true };
  }

  if (anonymousVisitorId) {
    // Check if this anonymous ID has been migrated to a user
    const user = await prisma.user.findUnique({
      where: { anonymousId: anonymousVisitorId },
      select: { id: true },
    });

    if (user) {
      return { visitorId: user.id, isAuthenticated: true };
    }

    return { visitorId: anonymousVisitorId, isAuthenticated: false };
  }

  // Generate a temporary ID for this request
  return { visitorId: `anon_${Date.now()}`, isAuthenticated: false };
}
