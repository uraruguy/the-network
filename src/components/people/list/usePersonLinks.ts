"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { useMemo, useRef } from "react";
import { NAV_FORWARD } from "@/components/shell/transitions";
import { rememberListPosition } from "@/lib/people/list-memory";
import { prefetchPerson } from "@/lib/queries/people";

/** The page itself, not just its loading skeleton (see useIntentPrefetch). */
const FULL = { kind: "full" as PrefetchKind };

/**
 * One set of link handlers for a whole list of people, by id: prefetch on intent, and open with
 * the push transition. `onOpen` runs before the navigation starts, so the opened row can mount
 * the shared avatar the profile morphs from.
 */
export function usePersonLinks(onOpen: (id: string) => void) {
  const router = useRouter();
  const qc = useQueryClient();
  const last = useRef("");
  return useMemo(() => {
    const prefetchPage = (id: string) => {
      if (id === last.current) return;
      last.current = id;
      router.prefetch(`/people/${id}`, FULL);
    };
    /** The page shells only (no data in them, cached by the router), so a tap doesn't wait for the network. */
    const warmPages = (ids: readonly string[]) => {
      if (navigator.onLine) for (const id of ids) router.prefetch(`/people/${id}`, FULL);
    };
    const prefetch = (id: string) => {
      prefetchPage(id);
      prefetchPerson(qc, id);
    };
    const open = (id: string) => {
      prefetch(id);
      rememberListPosition(id);
      onOpen(id);
      router.push(`/people/${id}`, { transitionTypes: NAV_FORWARD });
    };
    return { prefetchPage, prefetch, open, warmPages };
  }, [router, qc, onOpen]);
}
