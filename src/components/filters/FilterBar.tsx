"use client";
import "./filters.css";
import { SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { clearFacets, FACETS, sameFacets, selectedValueCount, type Facet, type PeopleFilters } from "@/lib/filters/people-filters";
import { useCacheReady } from "@/lib/offline/useCacheReady";
import type { SortKey } from "@/lib/filters/sort";
import type { PersonIndexRow } from "@/lib/queries/types";
import { cn } from "@/lib/utils";
import { FacetPill } from "./FacetPicker";
import { FacetSheet } from "./FacetSheet";
import { useFacetOptions } from "./facet-options";
import { FilterChips } from "./FilterChips";
import { FilterContext, type FilterScope } from "./filter-context";
import { QueryField } from "./QueryField";
import { SortMenu } from "./SortMenu";

export type FilterBarProps = {
  filters: PeopleFilters;
  onChange: (next: PeopleFilters) => void;
  /** Rows the counts are computed from (the full index, not the filtered result). */
  people: readonly PersonIndexRow[];
  facets?: readonly Facet[];
  variant?: "page" | "map";
  /** Adds the sort control beside the search (people list). */
  sort?: SortKey;
  onSortChange?: (sort: SortKey) => void;
  searchPlaceholder?: string;
  searchRef?: Ref<HTMLInputElement>;
};

/**
 * Search + facets (Category / Warmth / Activities / Tags / City / Lists), multi-select with live counts.
 * Page: sticky; facets are pills from `sm` up, on phones a Filters sheet with the active values as
 * chips below the field. `variant="map"` is the compact glass version over the globe.
 */
export function FilterBar({ filters, onChange, people, facets: all = FACETS, variant = "page", sort, onSortChange, searchPlaceholder = "Search people", searchRef }: FilterBarProps) {
  const map = variant === "map";
  const options = useFacetOptions(people);
  const ready = useCacheReady();
  const facets = all.filter((f) => f !== "list" || (ready && options.list.length) || filters.listIds.length);
  const [sheetOpen, setSheetOpen] = useState(false);

  // The facets alone, same object while only the search changes: pills and chips stay out of typing.
  const [selection, setSelection] = useState(filters);
  if (selection !== filters && !sameFacets(selection, filters)) setSelection(filters);

  const latest = useRef({ filters, onChange });
  useEffect(() => {
    latest.current = { filters, onChange };
  }, [filters, onChange]);
  const update = useCallback<FilterScope["update"]>((change) => {
    const next = change(latest.current.filters);
    // Ahead of the render, so a second change before it doesn't undo the first.
    latest.current.filters = next;
    latest.current.onChange(next);
  }, []);
  const clearAll = useCallback(() => update((f) => clearFacets(f)), [update]);
  const scope = useMemo(() => ({ filters, update, people }), [filters, update, people]);
  const active = selectedValueCount(selection);

  const search = (
    <QueryField
      ref={searchRef}
      value={filters.q}
      onChange={(q) => update((f) => ({ ...f, q }))}
      placeholder={searchPlaceholder}
      aria-label={searchPlaceholder}
      size={map ? "md" : "lg"}
      className={map ? "h-9" : "min-w-0 flex-1"}
    />
  );
  const pills = (
    <div
      role="toolbar"
      aria-label="Filters"
      className={cn("no-scrollbar flex items-center gap-1.5 overflow-x-auto overscroll-x-contain", !map && "-mx-[var(--page-px)] px-[var(--page-px)] pt-2 max-sm:hidden")}
    >
      {facets.map((facet) => (
        <FacetPill key={facet} facet={facet} options={options[facet]} selection={selection} update={update} />
      ))}
      {active > 0 && (
        <button type="button" onClick={clearAll} className="filter-pill filter-pop hit-44 px-2.5 text-fg-3 hover:text-fg">
          Clear all
        </button>
      )}
    </div>
  );

  if (map) {
    return (
      <FilterContext value={scope}>
        <div className="glass-map flex min-w-0 flex-col gap-2 rounded-lg p-2">
          {search}
          {pills}
        </div>
      </FilterContext>
    );
  }

  return (
    <FilterContext value={scope}>
      <StickyBar>
        <div className="flex items-center gap-1">
          {search}
          <button
            type="button"
            aria-label={active ? `Filters, ${active} active` : "Filters"}
            aria-haspopup="dialog"
            onClick={() => setSheetOpen(true)}
            className={cn("pressable relative ml-1 grid size-11 shrink-0 place-items-center rounded-full outline-offset-2 sm:hidden", active ? "text-accent-text" : "text-fg-2")}
          >
            <SlidersHorizontal size={19} strokeWidth={2.1} aria-hidden />
            {active > 0 && (
              <span key={active} aria-hidden className="filter-pop absolute top-0.5 right-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-accent-fill px-1 text-caption2 font-semibold text-accent-fg tabular-nums">
                {active}
              </span>
            )}
          </button>
          {sort && onSortChange && <SortMenu value={sort} onChange={onSortChange} />}
        </div>
        {pills}
        <FilterChips facets={facets} selection={selection} options={options} update={update} onClear={clearAll} />
      </StickyBar>
      <FacetSheet open={sheetOpen} onOpenChange={setSheetOpen} active={active > 0} onClear={clearAll} options={options} facets={facets} />
    </FilterContext>
  );
}

/** Sticks below the status bar; once content scrolls under it, canvas-coloured glass fades in behind. */
function StickyBar({ children }: { children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (!bar.current || !sentinel.current) return;
    const top = Math.round(parseFloat(getComputedStyle(bar.current).top)) || 0;
    const io = new IntersectionObserver(([e]) => setStuck(!e!.isIntersecting && e!.boundingClientRect.top <= top), { rootMargin: `${-top}px 0px 0px 0px` });
    io.observe(sentinel.current);
    return () => io.disconnect();
  }, []);
  return (
    <>
      <div ref={sentinel} aria-hidden className="-mb-px h-px" />
      <div ref={bar} data-filter-bar="" data-stuck={stuck ? "" : undefined} className="sticky top-[var(--sat)] z-20 py-2">
        <div aria-hidden className="filter-bar-bg" />
        {children}
      </div>
    </>
  );
}
