"use client";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

/**
 * Where a tap is on its way to. The URL only changes once the next page is here, which on a slow
 * connection leaves a tap without any answer: tabs show this instead (`useShownPathname`), and
 * NavProgress marks what was tapped. `navigationStarted` runs for every navigation of the router
 * (src/instrumentation-client.ts).
 */
type Pending = { from: string; pathname: string; pressed: Element | null };

/** Compared parsed, as `useSearchParams` spells it: %20 and + are the same query. */
const pageKey = (pathname: string, search: URLSearchParams | string) => `${pathname}?${search}`;

let pending: Pending | null = null;
const listeners = new Set<() => void>();
// A page the browser brings back whole (after a full page load) still has the wait it was left with.
if (typeof window !== "undefined") window.addEventListener("pageshow", (e) => e.persisted && set(null));

function set(next: Pending | null) {
  pending?.pressed?.removeAttribute("data-nav-pending");
  next?.pressed?.setAttribute("data-nav-pending", "");
  pending = next;
  listeners.forEach((l) => l());
}

export function navigationStarted(url: string, type: "push" | "replace" | "traverse") {
  const { pathname, searchParams } = new URL(url, window.location.href);
  const from = pageKey(window.location.pathname, new URLSearchParams(window.location.search));
  // Back and forward are already there; the page itself (or a place on it) has nothing to wait for.
  if (type === "traverse" || pageKey(pathname, searchParams) === from) return set(null);
  const target = window.event?.type === "click" ? window.event.target : null;
  set({ from, pathname, pressed: target instanceof Element ? target.closest("a, button") : null });
}

/** The page at this URL is on screen. Any other than the one left ends the wait: a filter changed there meanwhile cancels the navigation. */
export function navigationArrived(pathname: string, search: string) {
  if (pending && pageKey(pathname, search) !== pending.from) set(null);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** The path being opened, or null when nothing is on its way. */
export const usePendingPathname = () =>
  useSyncExternalStore(
    subscribe,
    () => pending?.pathname ?? null,
    () => null,
  );

/** The path to show as current: the one being opened from the moment it's tapped. */
export function useShownPathname(): string {
  const pathname = usePathname();
  return usePendingPathname() ?? pathname;
}
