"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { readListMemory, sameListHref, saveListPosition } from "@/lib/people/list-memory";

/**
 * Where you were in the list, read once per visit: the person opened last (stays tinted) and, for
 * the same list (same filters, search and sort), the scroll offset. Leaving the list any way
 * (tab bar, a note hit) keeps the spot too.
 */
export function useListMemory(href: string) {
  const [memory] = useState(() => (typeof window === "undefined" ? null : readListMemory()));
  // Compared with the router's URL, not window.location: after router.replace (removing someone)
  // this renders before the address bar changes.
  const [restore] = useState(() => (memory && sameListHref(memory.href, href) ? { scrollY: memory.scrollY, personId: memory.personId } : null));
  const latest = useRef(href);
  useEffect(() => {
    latest.current = href;
  }, [href]);

  // Tracked while here and saved in a layout cleanup, before the next page scrolls the window.
  useLayoutEffect(() => {
    const mountedAt = Date.now();
    let y = window.scrollY;
    let raf = 0;
    const onScroll = () => {
      raf ||= requestAnimationFrame(() => {
        raf = 0;
        // Once the URL has moved on, the next page is scrolling the window: not our offset.
        if (window.location.pathname === "/people") y = window.scrollY;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
      const m = readListMemory();
      const same = !!m && sameListHref(m.href, latest.current);
      // A row opened during this visit saved its own snapshot (exact offset, who): it wins, however
      // long the profile took to open.
      if (same && m.at >= mountedAt) return;
      saveListPosition({ href: latest.current, scrollY: y, personId: same ? m.personId : null });
    };
  }, []);

  return { lastOpenedId: memory?.personId ?? null, restore };
}
