"use client";
import { createContext, use } from "react";
import type { PeopleFilters, PeopleRow } from "@/lib/filters/people-filters";

/**
 * The live filters, search included. Only what is on screen and needs them reads this (an open
 * picker's counts), so typing never re-renders the pills or counts a closed picker.
 */
export type FilterScope = {
  filters: PeopleFilters;
  /** Changes the latest filters (safe to call from memoised children). */
  update: (change: (f: PeopleFilters) => PeopleFilters) => void;
  /** The full index the counts are computed from. */
  people: readonly PeopleRow[];
};

export const FilterContext = createContext<FilterScope | null>(null);

export function useFilterScope(): FilterScope {
  const scope = use(FilterContext);
  if (!scope) throw new Error("Render facet pickers inside a FilterBar");
  return scope;
}
