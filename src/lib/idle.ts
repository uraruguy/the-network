"use client";
import { useIsFetching, useIsRestoring } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState } from "react";

/**
 * True for good once everything the page asked for has arrived or failed. What is only for later
 * (other pages, closed sheets) waits for it: on a weak connection it would hold up the people.
 */
export function usePageLoaded(): boolean {
  const restoring = useIsRestoring();
  const loading = useIsFetching({ predicate: (q) => q.state.data === undefined });
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (restoring || loading) return;
    // Not at once: after the restore the page's own queries only start with this commit.
    const t = setTimeout(() => setLoaded(true), 100);
    return () => clearTimeout(t);
  }, [restoring, loading]);
  return loaded;
}

/**
 * Runs `fn` once after mount when the page has loaded and the main thread is idle, within `timeout`
 * ms of loading at the latest (Safari has no requestIdleCallback: after 1.5 s). For warming chunks
 * and mounting off-screen UI without competing with the first paint, the data or a tap.
 */
export function useOnIdle(fn: () => void, timeout = 3000) {
  const run = useEffectEvent(fn);
  const loaded = usePageLoaded();
  useEffect(() => {
    if (!loaded) return;
    if (typeof requestIdleCallback === "function") {
      const id = requestIdleCallback(() => run(), { timeout });
      return () => cancelIdleCallback(id);
    }
    const t = setTimeout(() => run(), 1500);
    return () => clearTimeout(t);
  }, [loaded, timeout]);
}
