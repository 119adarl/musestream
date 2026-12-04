"use client";

import { useSyncExternalStore } from "react";

const subscribeNever = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * False during server render and hydration, true afterwards.
 *
 * Use it to derive values that depend on browser-only storage
 * (localStorage, navigator) without a hydration mismatch and without a
 * mount effect that copies them into state.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribeNever, getClientSnapshot, getServerSnapshot);
}
