"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * false during server rendering and the hydration render, true afterwards.
 *
 * Use it to gate anything that depends on browser-only globals (like
 * `window.ethereum`) so the server HTML and the first client render match —
 * otherwise React reports a hydration mismatch.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
