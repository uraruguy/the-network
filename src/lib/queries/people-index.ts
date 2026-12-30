"use client";
/**
 * People-list reads layered on the cached index: the filtered + sorted list (instant, offline)
 * and the "In notes" full-text search shown under it.
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { filterPeople, isEmpty, warmSearch, type PeopleFilters } from "@/lib/filters/people-filters";
import { rankByName, sortPeople, type SortKey } from "@/lib/filters/sort";
import { useCacheReady } from "@/lib/offline/useCacheReady";
import { keys } from "./keys";
import { useEveryone, usePeopleIndex } from "./people";
import type { NoteSearchHit, PersonIndexRow } from "./types";

const NO_PEOPLE: PersonIndexRow[] = [];

/** `value`, updated only after it has been stable for `delay` ms. */
export function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

/**
 * The people list for `filters` + `sort`, computed from the cached index off the urgent path
 * (`useDeferredValue`), so typing stays instant even with thousands of rows.
 */
export function usePeopleList(filters: PeopleFilters, sort: SortKey) {
  return useFilteredList(usePeopleIndex(), filters, sort);
}

/** The same over people to meet as well. */
export function useEveryoneList(filters: PeopleFilters, sort: SortKey) {
  return useFilteredList(useEveryone(), filters, sort);
}

function useFilteredList(index: ReturnType<typeof usePeopleIndex>, filters: PeopleFilters, sort: SortKey) {
  // Cached rows only once they may render (see useCacheReady): server HTML and hydration agree.
  const ready = useCacheReady();
  const all = (ready ? index.data : undefined) ?? NO_PEOPLE;
  const deferredFilters = useDeferredValue(filters);
  const deferredSort = useDeferredValue(sort);
  useEffect(() => warmSearch(all), [all]);
  // Sorted once per index and order: a keystroke only filters and re-ranks.
  const sorted = useMemo(() => sortPeople(all, deferredSort), [all, deferredSort]);
  const rows = useMemo(() => rankByName(filterPeople(sorted, deferredFilters), deferredFilters.q), [sorted, deferredFilters]);
  /** Identity changes with the filters and sort `rows` reflect, not when a person changes. */
  const view = useMemo(() => ({ filters: deferredFilters, sort: deferredSort }), [deferredFilters, deferredSort]);
  return {
    /** Every person (facet counts are computed from this). */
    all,
    rows,
    view,
    filtered: !isEmpty(deferredFilters),
    /** The visible rows still reflect older filters/sort. */
    isStale: deferredFilters !== filters || deferredSort !== sort,
    /** Nothing to show yet (cache restoring or first fetch). */
    isPending: !ready || index.isPending,
    isError: index.isError,
    isFetching: index.isFetching,
    refetch: index.refetch,
  };
}

export const NOTE_SEARCH_MIN = 2;

/**
 * Note hits for the people search box: debounced 250ms, keeps the previous hits while typing,
 * and is never persisted offline (short gcTime, `meta.persist = false`).
 */
export function usePeopleNoteSearch(query: string, { limit = 20 }: { limit?: number } = {}) {
  const q = useDebouncedValue(query.trim(), 250);
  const enabled = q.length >= NOTE_SEARCH_MIN;
  const result = useQuery({
    queryKey: keys.noteSearch(q),
    queryFn: ({ signal }) => api.get<NoteSearchHit[]>(`/api/notes?${new URLSearchParams({ q, limit: String(limit) })}`, { signal }),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    gcTime: 60_000,
    retry: false,
    meta: { persist: false },
  });
  return {
    ...result,
    /** The debounced query the hits belong to. */
    query: q,
    hits: enabled ? (result.data ?? []) : [],
    /** The input is ahead of the hits (debouncing or fetching). */
    isUpdating: enabled && (q !== query.trim() || result.isFetching),
  };
}
