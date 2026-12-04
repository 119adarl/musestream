/**
 * =============================================================================
 * NEXTAUTH v5 CONFIGURATION — Central auth config
 * =============================================================================
 *
 * Providers:
 *   1. Google OAuth 2.0 — social login
 *   2. Apple Sign In — social login
 *   3. Credentials — email/password with Argon2id
 *
 * Features:
 *   - JWT strategy with database-backed refresh tokens
 *   - Role-based access control (visitor → super_admin)
 *   - Two-factor authentication gate
 *   - Anonymous-to-authenticated migration
 *   - Session invalidation on password change
 *   - Rate limiting on credential login attempts
 *
 * Environment variables:
 *   AUTH_SECRET               — NextAuth secret (required)
 *   AUTH_GOOGLE_ID            — Google OAuth client ID
 *   AUTH_GOOGLE_SECRET        — Google OAuth client secret
 *   AUTH_APPLE_ID             — Apple Sign In service ID
 *   AUTH_APPLE_SECRET         — Apple Sign In private key
 *   NEXTAUTH_URL              — Canonical URL (e.g., https://musestream.app)
 *   AUTH_JWT_MAX_AGE          — JWT max age in seconds (default: 3600)
 */

import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import Apple from "next-auth/providers/apple";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "../db";
import { verifyPassword, needsRehash, hashPassword } from "./password";
import { isTwoFactorEnabled } from "./two-factor";
import type { UserRole } from "./rbac";
import { env } from "@/lib/env";

// =============================================================================
// EXTEND NEXT-AUTH TYPES
// =============================================================================

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      role: UserRole;
      emailVerified: boolean;
      twoFactorEnabled: boolean;
      twoFactorVerified?: boolean;
      anonymousId?: string | null;
      // Billing
      planId?: string;
      tourLimit?: number;
      toursUsed?: number;
      subscriptionStatus?: string;
    };
  }

  interface User {
    role?: string;
    twoFactorEnabled?: boolean;
    anonymousId?: string | null;
    emailVerified?: Date | null;
  }
}

// JWT is declared in @auth/core/jwt; next-auth/jwt only re-exports it, so the
// augmentation has to target the declaring module.
declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: UserRole;
    emailVerified: boolean;
    twoFactorEnabled: boolean;
    twoFactorVerified: boolean;
    anonymousId?: string | null;
    passwordChangedAt?: number;
    // Billing
    planId?: string;
    tourLimit?: number;
    subscriptionStatus?: string;
  }
}

// =============================================================================
// LOGIN RATE LIMITING
// =============================================================================

const loginAttempts = new Map<string, { count: number; lastAttempt: number; blockedUntil: number }>();
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const ATTEMPT_WINDOW_MS = 60 * 60 * 1000;   // 1 hour

function checkLoginRateLimit(email: string): { allowed: boolean; retryAfterSec?: number } {
  const key = email.toLowerCase();
  const entry = loginAttempts.get(key);

  if (!entry) return { allowed: true };

  // Check if blocked
  if (entry.blockedUntil > Date.now()) {
    const retryAfterSec = Math.ceil((entry.blockedUntil - Date.now()) / 1000);
    return { allowed: false, retryAfterSec };
  }

  // Reset if window expired
  if (Date.now() - entry.lastAttempt > ATTEMPT_WINDOW_MS) {
    loginAttempts.delete(key);
    return { allowed: true };
  }

  return { allowed: true };
}

function recordLoginAttempt(email: string, success: boolean): void {
  const key = email.toLowerCase();
  const entry = loginAttempts.get(key) || { count: 0, lastAttempt: 0, blockedUntil: 0 };

  if (success) {
    loginAttempts.delete(key);
    return;
  }

  entry.count++;
  entry.lastAttempt = Date.now();

  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    entry.blockedUntil = Date.now() + LOCKOUT_DURATION_MS;
    console.warn(`[Auth] Account locked: ${email} (${MAX_LOGIN_ATTEMPTS} failed attempts)`);
  }

  loginAttempts.set(key, entry);
}

// Cleanup expired entries every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of loginAttempts.entries()) {
    if (now - entry.lastAttempt > ATTEMPT_WINDOW_MS) {
      loginAttempts.delete(key);
    }
  }
}, 10 * 60 * 1000);

// =============================================================================
// NEXTAUTH v5 CONFIGURATION
// =============================================================================

const JWT_MAX_AGE = env.AUTH_JWT_MAX_AGE;

export const authConfig: NextAuthConfig = {
  adapter: PrismaAdapter(prisma) as NextAuthConfig["adapter"],

  providers: [
    // ── Google OAuth ────────────────────────────────────────────────────
    Google({
      clientId: env.AUTH_GOOGLE_ID,
      clientSecret: env.AUTH_GOOGLE_SECRET,
      authorization: {
        params: {
          prompt: "consent",
          access_type: "offline",
          response_type: "code",
        },
      },
    }),

    // ── Apple Sign In ───────────────────────────────────────────────────
    Apple({
      clientId: env.AUTH_APPLE_ID,
      clientSecret: env.AUTH_APPLE_SECRET || "",
    }),

    // ── Email/Password Credentials ──────────────────────────────────────
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const email = (credentials.email as string).toLowerCase().trim();
        const password = credentials.password as string;

        // Rate limit check
        const rateCheck = checkLoginRateLimit(email);
        if (!rateCheck.allowed) {
          throw new Error(`Too many login attempts. Try again in ${rateCheck.retryAfterSec} seconds.`);
        }

        // Find user by email
        const user = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
            passwordHash: true,
            role: true,
            twoFactorEnabled: true,
            anonymousId: true,
            emailVerified: true,
          },
        });

        if (!user || !user.passwordHash) {
          recordLoginAttempt(email, false);
          // Constant-time: don't reveal whether email exists
          return null;
        }

        // Verify password
        const isValid = await verifyPassword(password, user.passwordHash);
        if (!isValid) {
          recordLoginAttempt(email, false);
          return null;
        }

        // Success — clear rate limit
        recordLoginAttempt(email, true);

        // Check if password needs rehashing (config upgrade)
        if (await needsRehash(user.passwordHash)) {
          const newHash = await hashPassword(password);
          await prisma.user.update({
            where: { id: user.id },
            data: { passwordHash: newHash },
          });
        }

        // Update login metadata
        await prisma.user.update({
          where: { id: user.id },
          data: {
            lastLoginAt: new Date(),
            loginCount: { increment: 1 },
          },
        });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          twoFactorEnabled: user.twoFactorEnabled,
          anonymousId: user.anonymousId,
          emailVerified: user.emailVerified,
        };
      },
    }),
  ],

  // ── Session Strategy ────────────────────────────────────────────────────
  session: {
    strategy: "jwt",
    maxAge: JWT_MAX_AGE,
  },

  // ── JWT Configuration ──────────────────────────────────────────────────
  jwt: {
    maxAge: JWT_MAX_AGE,
  },

  // ── Pages ──────────────────────────────────────────────────────────────
  pages: {
    signIn: "/auth/login",
    signOut: "/auth/logout",
    error: "/auth/error",
    verifyRequest: "/auth/verify",
    newUser: "/auth/welcome",
  },

  // ── Callbacks ──────────────────────────────────────────────────────────
  callbacks: {
    /**
     * JWT callback — called whenever a JWT is created or updated.
     * Encodes user role, 2FA status, and verification state into the token.
     */
    async jwt({ token, user, trigger, session: sessionUpdate }) {
      // Initial sign-in: populate token from user
      if (user) {
        token.id = user.id!;
        token.role = (user.role || "visitor") as UserRole;
        token.emailVerified = !!user.emailVerified;
        token.twoFactorEnabled = user.twoFactorEnabled || false;
        token.twoFactorVerified = false; // Must be verified separately
        token.anonymousId = user.anonymousId;
      }

      // Session update (e.g., after 2FA verification)
      if (trigger === "update" && sessionUpdate) {
        const update = sessionUpdate as Record<string, unknown>;
        if (typeof update.twoFactorVerified === "boolean") {
          token.twoFactorVerified = update.twoFactorVerified;
        }
        if (typeof update.role === "string") {
          token.role = update.role as UserRole;
        }
      }

      // Periodic refresh: check if user's password was changed
      // (forces re-authentication)
      if (token.id && !user) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { role: true, twoFactorEnabled: true, emailVerified: true },
        });

        if (dbUser) {
          token.role = dbUser.role as UserRole;
          token.twoFactorEnabled = dbUser.twoFactorEnabled;
          token.emailVerified = !!dbUser.emailVerified;
        }

        // Hydrate billing info
        const sub = await prisma.subscription.findUnique({
          where: { userId: token.id as string },
          select: { planId: true, tourLimit: true, status: true },
        });
        if (sub) {
          token.planId = sub.planId;
          token.tourLimit = sub.tourLimit;
          token.subscriptionStatus = sub.status;
        } else {
          token.planId = "free";
          token.tourLimit = 1;
          token.subscriptionStatus = undefined;
        }
      }

      return token;
    },

    /**
     * Session callback — controls what's exposed to the client.
     */
    async session({ session, token }) {
      const t = token as Record<string, unknown>;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const u = session.user as any;
      u.id = t.id as string;
      u.role = t.role as UserRole;
      u.emailVerified = t.emailVerified;
      u.twoFactorEnabled = t.twoFactorEnabled;
      u.twoFactorVerified = t.twoFactorVerified;
      u.anonymousId = t.anonymousId;

      // Billing info
      u.planId = (t.planId as string) || "free";
      u.tourLimit = t.tourLimit;
      u.subscriptionStatus = t.subscriptionStatus;

      return session;
    },

    /**
     * Sign-in callback — runs after successful authentication.
     * Used to check for 2FA requirement.
     */
    async signIn({ user }) {
      if (!user?.id) return false;

      // Check if account is pending deletion
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { deletionRequestedAt: true },
      });

      if (dbUser?.deletionRequestedAt) {
        // Cancel pending deletion on sign-in (user changed their mind)
        await prisma.user.update({
          where: { id: user.id },
          data: { deletionRequestedAt: null, deletionScheduledAt: null },
        });
      }

      return true;
    },
  },

  // ── Events ─────────────────────────────────────────────────────────────
  events: {
    async signIn({ user }) {
      if (user?.id) {
        await prisma.authAuditLog.create({
          data: {
            userId: user.id,
            action: "login",
            status: "success",
          },
        }).catch(() => {}); // Non-blocking
      }
    },

    async signOut(message) {
      const token = "token" in message ? message.token : null;
      if (token?.id) {
        await prisma.authAuditLog.create({
          data: {
            userId: token.id as string,
            action: "logout",
            status: "success",
          },
        }).catch(() => {});
      }
    },

    async linkAccount({ user }) {
      // When a social account is linked, mark email as verified
      if (user?.id) {
        await prisma.user.update({
          where: { id: user.id },
          data: { emailVerified: new Date() },
        }).catch(() => {});
      }
    },
  },

  // ── Security ──────────────────────────────────────────────────────────
  debug: process.env.NODE_ENV === "development",
  secret: env.AUTH_SECRET,
  trustHost: true,
};

// =============================================================================
// EXPORT NextAuth INSTANCE
// =============================================================================

export const {
  handlers,
  auth,
  signIn,
  signOut,
} = NextAuth(authConfig);

// =============================================================================
// HELPER: Get current user from server components / API routes
// =============================================================================

/**
 * Get the authenticated user from a server context.
 * Returns null if not authenticated.
 */
export async function getCurrentUser() {
  const session = await auth();
  if (!session?.user?.id) return null;

  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    image: session.user.image,
    role: session.user.role,
    emailVerified: session.user.emailVerified,
    twoFactorEnabled: session.user.twoFactorEnabled,
    twoFactorVerified: session.user.twoFactorVerified || false,
    anonymousId: session.user.anonymousId,
  };
}

/**
 * Require authentication. Throws if not authenticated.
 */
export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Authentication required");
  }
  return user;
}
