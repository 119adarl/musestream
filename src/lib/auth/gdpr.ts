/**
 * =============================================================================
 * GDPR ACCOUNT DELETION — "Right to be Forgotten" (Art. 17)
 * =============================================================================
 *
 * Implements a complete account deletion flow:
 *
 *   1. User requests deletion → 14-day grace period
 *   2. During grace period: account is deactivated but data preserved
 *   3. User can cancel by logging in during grace period
 *   4. After grace period: all personal data permanently erased
 *
 * Data erased:
 *   - User profile (name, email, image)
 *   - OAuth accounts and tokens
 *   - Auth sessions and refresh tokens
 *   - Email verification and password reset tokens
 *   - 2FA secrets and backup codes
 *   - Visit behaviors (anonymized, not deleted — keeps analytics intact)
 *   - Visitor preferences
 *   - Audit logs (anonymized for compliance records)
 *
 * Data retained (anonymized):
 *   - Visit sessions (visitorId replaced with "[deleted]")
 *   - Aggregate analytics (no PII)
 *   - Audit logs with userId set to null
 */

import { prisma } from "../db";

// =============================================================================
// TYPES
// =============================================================================

export interface DeletionRequestResult {
  userId: string;
  scheduledAt: Date;
  gracePeriodDays: number;
  message: string;
}

export interface DeletionExecutionResult {
  userId: string;
  accountsDeleted: number;
  sessionsDeleted: number;
  tokensDeleted: number;
  behaviorsAnonymized: number;
  preferencesDeleted: number;
  auditLogsAnonymized: number;
  userDeleted: boolean;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

/** Grace period before permanent deletion (GDPR allows reasonable delay) */
const GRACE_PERIOD_DAYS = 14;

// =============================================================================
// REQUEST DELETION
// =============================================================================

/**
 * Request account deletion. Starts the grace period.
 *
 * During the grace period:
 * - Account is marked as pending deletion
 * - User can still log in (which cancels the deletion)
 * - No data is modified
 */
export async function requestAccountDeletion(userId: string): Promise<DeletionRequestResult> {
  const now = new Date();
  const scheduledAt = new Date(now.getTime() + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000);

  await prisma.user.update({
    where: { id: userId },
    data: {
      deletionRequestedAt: now,
      deletionScheduledAt: scheduledAt,
    },
  });

  // Audit log
  await prisma.authAuditLog.create({
    data: {
      userId,
      action: "deletion_requested",
      status: "success",
      metadata: { scheduledAt: scheduledAt.toISOString(), gracePeriodDays: GRACE_PERIOD_DAYS },
    },
  });

  console.log(`[GDPR] Deletion requested for user ${userId}, scheduled for ${scheduledAt.toISOString()}`);

  return {
    userId,
    scheduledAt,
    gracePeriodDays: GRACE_PERIOD_DAYS,
    message: `Account deletion scheduled for ${scheduledAt.toLocaleDateString()}. Log in to cancel.`,
  };
}

// =============================================================================
// CANCEL DELETION
// =============================================================================

/**
 * Cancel a pending account deletion.
 * Called automatically when user logs in during grace period.
 */
export async function cancelAccountDeletion(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { deletionRequestedAt: true },
  });

  if (!user?.deletionRequestedAt) return false;

  await prisma.user.update({
    where: { id: userId },
    data: {
      deletionRequestedAt: null,
      deletionScheduledAt: null,
    },
  });

  await prisma.authAuditLog.create({
    data: {
      userId,
      action: "deletion_cancelled",
      status: "success",
    },
  });

  console.log(`[GDPR] Deletion cancelled for user ${userId}`);
  return true;
}

// =============================================================================
// EXECUTE DELETION (permanent)
// =============================================================================

/**
 * Permanently delete a user's personal data.
 *
 * This is IRREVERSIBLE. Only call after the grace period has expired.
 * Should be run by a cron job, not directly by the user.
 */
export async function executeAccountDeletion(userId: string): Promise<DeletionExecutionResult> {
  const result: DeletionExecutionResult = {
    userId,
    accountsDeleted: 0,
    sessionsDeleted: 0,
    tokensDeleted: 0,
    behaviorsAnonymized: 0,
    preferencesDeleted: 0,
    auditLogsAnonymized: 0,
    userDeleted: false,
  };

  try {
    await prisma.$transaction(async (tx) => {
      // 1. Delete OAuth accounts
      const accounts = await tx.account.deleteMany({ where: { userId } });
      result.accountsDeleted = accounts.count;

      // 2. Delete auth sessions
      const sessions = await tx.authSession.deleteMany({ where: { userId } });
      result.sessionsDeleted = sessions.count;

      // 3. Delete tokens
      const [emailTokens, resetTokens, refreshTokens, twoFactor] = await Promise.all([
        tx.emailVerificationToken.deleteMany({ where: { userId } }),
        tx.passwordResetToken.deleteMany({ where: { userId } }),
        tx.refreshToken.deleteMany({ where: { userId } }),
        tx.twoFactorSecret.deleteMany({ where: { userId } }),
      ]);
      result.tokensDeleted = emailTokens.count + resetTokens.count + refreshTokens.count + twoFactor.count;

      // 4. Anonymize visit behaviors (keep for aggregate analytics)
      const behaviors = await tx.visitBehavior.updateMany({
        where: { visitorId: userId },
        data: { visitorId: "[deleted]", questionText: null },
      });
      result.behaviorsAnonymized = behaviors.count;

      // 5. Anonymize visit sessions
      await tx.visitSession.updateMany({
        where: { OR: [{ userId }, { visitorId: userId }] },
        data: { userId: null, visitorId: "[deleted]" },
      });

      // Also anonymize sessions linked via anonymousId
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { anonymousId: true },
      });

      if (user?.anonymousId) {
        await tx.visitSession.updateMany({
          where: { visitorId: user.anonymousId },
          data: { visitorId: "[deleted]", userId: null },
        });
        await tx.visitBehavior.updateMany({
          where: { visitorId: user.anonymousId },
          data: { visitorId: "[deleted]", questionText: null },
        });
      }

      // 6. Delete visitor preferences
      const prefs = await tx.visitorPreferences.deleteMany({
        where: { OR: [{ visitorId: userId }, ...(user?.anonymousId ? [{ visitorId: user.anonymousId }] : [])] },
      });
      result.preferencesDeleted = prefs.count;

      // 7. Anonymize audit logs (keep for compliance but remove PII link)
      const logs = await tx.authAuditLog.updateMany({
        where: { userId },
        data: { userId: null, metadata: { anonymized: true, deletedAt: new Date().toISOString() } },
      });
      result.auditLogsAnonymized = logs.count;

      // 8. Delete the user record itself
      await tx.user.delete({ where: { id: userId } });
      result.userDeleted = true;
    });

    console.log(
      `[GDPR] User ${userId} permanently deleted: ` +
        `${result.accountsDeleted} accounts, ${result.sessionsDeleted} sessions, ` +
        `${result.tokensDeleted} tokens, ${result.behaviorsAnonymized} behaviors anonymized`
    );
  } catch (error) {
    console.error(
      `[GDPR] Deletion failed for user ${userId}:`,
      error instanceof Error ? error.message : error
    );
    throw error;
  }

  return result;
}

// =============================================================================
// CRON: Process pending deletions
// =============================================================================

/**
 * Find and execute all accounts past their grace period.
 * Run this via cron daily.
 */
export async function processPendingDeletions(): Promise<{
  processed: number;
  failed: number;
  errors: Array<{ userId: string; error: string }>;
}> {
  const now = new Date();
  const errors: Array<{ userId: string; error: string }> = [];

  const pendingUsers = await prisma.user.findMany({
    where: {
      deletionScheduledAt: { lte: now },
      deletionRequestedAt: { not: null },
    },
    select: { id: true },
  });

  let processed = 0;
  let failed = 0;

  for (const user of pendingUsers) {
    try {
      await executeAccountDeletion(user.id);
      processed++;
    } catch (error) {
      failed++;
      errors.push({
        userId: user.id,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  if (pendingUsers.length > 0) {
    console.log(`[GDPR] Processed ${processed} deletions, ${failed} failures`);
  }

  return { processed, failed, errors };
}

// =============================================================================
// DATA EXPORT (GDPR Art. 20 — Right to Data Portability)
// =============================================================================

/**
 * Export all personal data for a user (GDPR data portability).
 * Returns a structured JSON object with all user data.
 */
export async function exportUserData(userId: string): Promise<Record<string, unknown>> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      accounts: {
        select: { provider: true, type: true, createdAt: true },
      },
    },
  });

  if (!user) throw new Error("User not found");

  const [sessions, behaviors, preferences] = await Promise.all([
    prisma.visitSession.findMany({
      where: { OR: [{ userId }, { visitorId: userId }, ...(user.anonymousId ? [{ visitorId: user.anonymousId }] : [])] },
      include: { visitPlan: { select: { museumName: true, estimatedDurationMin: true } } },
    }),
    prisma.visitBehavior.findMany({
      where: { OR: [{ visitorId: userId }, ...(user.anonymousId ? [{ visitorId: user.anonymousId }] : [])] },
    }),
    prisma.visitorPreferences.findFirst({
      where: { OR: [{ visitorId: userId }, ...(user.anonymousId ? [{ visitorId: user.anonymousId }] : [])] },
    }),
  ]);

  return {
    exportDate: new Date().toISOString(),
    profile: {
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      image: user.image,
      role: user.role,
      createdAt: user.createdAt,
    },
    linkedAccounts: user.accounts.map((a) => ({
      provider: a.provider,
      type: a.type,
      linkedAt: a.createdAt,
    })),
    visitHistory: sessions.map((s) => ({
      museum: s.visitPlan?.museumName,
      duration: s.visitPlan?.estimatedDurationMin,
      status: s.status,
      startedAt: s.startedAt,
      completedAt: s.completedAt,
    })),
    behaviorCount: behaviors.length,
    preferences: preferences
      ? {
          topics: preferences.topics,
          interests: preferences.interests,
          preferredDuration: preferences.preferredDuration,
          preferredPacing: preferences.preferredPacing,
        }
      : null,
  };
}
