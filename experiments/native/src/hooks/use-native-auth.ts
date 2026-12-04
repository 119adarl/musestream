/**
 * =============================================================================
 * useNativeAuth — Thin wrapper over AuthContext for use in screens
 * =============================================================================
 */

import { useAuthContext } from "@/src/native/auth-provider";

export function useNativeAuth() {
  return useAuthContext();
}
