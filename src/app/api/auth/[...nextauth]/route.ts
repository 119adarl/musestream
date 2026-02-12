/**
 * NextAuth v5 Route Handler
 *
 * Handles all /api/auth/* routes:
 *   - /api/auth/signin
 *   - /api/auth/signout
 *   - /api/auth/callback/*
 *   - /api/auth/session
 *   - /api/auth/csrf
 *   - /api/auth/providers
 */

import { handlers } from "@/lib/auth";

export const { GET, POST } = handlers;
