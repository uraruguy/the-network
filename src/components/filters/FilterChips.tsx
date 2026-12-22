"use client";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { facetSelection, toggleFacetValue, type Facet, type PeopleFilters } from "@/lib/filters/people-filters";
import { spring } from "@/lib/motion";
import { withMissingSelected, type FacetOptions } from "./facet-options";
import type { FilterScope } from "./filter-context";

const POP = { initial: { opacity: 0, scale: 0.7 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.7 }, transition: spring.pop };

/** Phones: every selected value as its own chip; one tap removes it. */
export function FilterChips({ facets, selection, options, update, onClear }: { facets: readonly Facet[]; selection: PeopleFilters; options: FacetOptions; update: FilterScope["update"]; onClear: () => void }) {
  const chips = facets.flatMap((facet) => {
    const selected = facetSelection(selection, facet);
    if (!selected.length) return [];
    return withMissingSelected(facet, options[facet], selected)
      .filter((o) => selected.includes(o.value))
      .map((o) => ({ ...o, facet }));
  });
  return (
    <div role="group" aria-label="Active filters" className="no-scrollbar -mx-[var(--page-px)] flex gap-1.5 overflow-x-auto overscroll-x-contain px-[var(--page-px)] pt-2 empty:hidden sm:hidden">
      <AnimatePresence initial={false} mode="popLayout">
        {chips.map(({ facet, value, label, glyph }) => (
          <motion.button
            key={`${facet}:${value}`}
            layout="position"
            {...POP}
            type="button"
            aria-label={`Remove filter: ${label}`}
            onClick={() => update((f) => toggleFacetValue(f, facet, value))}
            className="filter-pill hit-44 gap-1.5 bg-accent-soft pr-2 pl-3 text-accent-text"
          >
            {glyph && <span aria-hidden>{glyph}</span>}
            <span className="max-w-[44vw] truncate">{label}</span>
            <X size={14} strokeWidth={2.6} aria-hidden className="shrink-0 opacity-70" />
          </motion.button>
        ))}
        {chips.length > 1 && (
          <motion.button key="clear" layout="position" {...POP} type="button" onClick={onClear} className="filter-pill hit-44 px-2.5 text-fg-3">
            Clear all
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
