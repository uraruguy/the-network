"use client";
import { ChevronRight, CircleCheck, Globe2, Plus, SearchX, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GlassButton } from "@/components/glass/GlassButton";
import { FilterBar } from "@/components/filters/FilterBar";
import { FollowUpSheet } from "@/components/followups/FollowUpSheet";
import { NAV_FORWARD } from "@/components/shell/transitions";
import { PeopleListSkeleton } from "@/components/skeletons";
import { confirm } from "@/components/ui/confirm";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton, iconButtonVariants } from "@/components/ui/IconButton";
import { toast } from "@/components/ui/Toast";
import { activeFacetCount, hrefWithFilters, type PeopleRow } from "@/lib/filters/people-filters";
import { replaceSearchParams, usePeopleFilters, usePeopleSort } from "@/lib/filters/usePeopleFilters";
import { usePersonWrites } from "@/lib/queries/people";
import { NOTE_SEARCH_MIN, usePeopleList } from "@/lib/queries/people-index";
import { DuplicateSuggestions } from "./DuplicateSuggestions";
import { AlphaIndex } from "./list/AlphaIndex";
import { NoteHits } from "./list/NoteHits";
import { useFold } from "./list/useFold";
import { useListMemory } from "./list/useListMemory";
import { useSelectMode } from "./list/useSelectMode";
import { PeopleVirtualList, type PeopleVirtualListHandle } from "./PeopleVirtualList";
import { NewPersonSheet } from "./PersonSheet";
import { SelectionBar } from "./SelectionBar";

const count = (n: number) => n.toLocaleString("en");

/**
 * People: title and count, sticky search and facets (URL-synced), a virtualized list of everyone
 * matching, and — while searching — matching notes underneath. Everything below the search field
 * re-renders in its transition (see QueryField), so typing never waits for the list.
 */
export function PeopleList() {
  const params = useSearchParams();
  const { filters, setFilters, clear } = usePeopleFilters();
  const [sort, setSort] = usePeopleSort();
  const list = usePeopleList(filters, sort);
  const { lastOpenedId, restore } = useListMemory(`/people${params.size ? `?${params}` : ""}`);

  // `?new=1` (from the tab bar / Home) opens the new-person sheet once, then leaves the URL.
  const wantsNew = params.get("new") === "1";
  const [newOpen, setNewOpen] = useState(wantsNew);
  const [sawNew, setSawNew] = useState(wantsNew);
  if (wantsNew !== sawNew) {
    setSawNew(wantsNew);
    if (wantsNew) setNewOpen(true);
  }
  useEffect(() => {
    if (wantsNew) replaceSearchParams((p) => p.delete("new"));
  }, [wantsNew]);

  const [followUp, setFollowUp] = useState<{ open: boolean; person: PeopleRow | null }>({ open: false, person: null });
  const openFollowUp = useCallback((person: PeopleRow) => setFollowUp({ open: true, person }), []);

  // "/" focuses the search field (desktop habit).
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || t?.closest("input, textarea, select, [contenteditable=true], [role=dialog]")) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const writes = usePersonWrites();
  const { leaving, fold } = useFold();
  const select = useSelectMode(useMemo(() => list.rows.map((p) => p.id), [list.rows]));
  const chosen = useMemo(() => (select.selected.size ? list.all.filter((p) => select.selected.has(p.id)) : []), [select.selected, list.all]);

  const removeChosen = async () => {
    const ids = chosen.map((p) => p.id);
    const label = chosen.length === 1 ? chosen[0]!.displayName : `${count(ids.length)} people`;
    const ok = await confirm({
      title: `Remove ${label}?`,
      message: "Their notes and follow-ups stay with them. Undo right after, or restore them anytime from Recently deleted.",
      confirmLabel: ids.length === 1 ? "Remove" : `Remove ${ids.length}`,
      destructive: true,
    });
    if (!ok) return;
    select.exit();
    await fold(ids, () => writes.removeMany(ids));
    toast.undo(`${label} removed`, () => void writes.restoreMany(ids).catch(() => {}), { description: "They’re in Recently deleted." });
  };

  const listHandle = useRef<PeopleVirtualListHandle>(null);
  const total = list.all.length;
  const shown = list.rows.length;
  // What the rows on screen reflect, so highlights and labels never run ahead of them.
  const query = list.view.filters.q.trim();
  const facets = activeFacetCount(list.view.filters);
  const alphaIndex = list.view.sort === "name" && !query && shown > 40;

  return (
    <>
      <header className="flex h-11 items-center gap-1">
        <h1 className="min-w-0 flex-1 truncate text-title1 text-fg sm:text-large-title">
          People
          {total > 0 && (
            <span role="status" className="ml-2.5 text-title3 font-normal text-fg-3 tabular-nums">
              {list.filtered ? `${count(shown)} of ${count(total)}` : count(total)}
            </span>
          )}
        </h1>
        {total > 0 &&
          (select.selecting ? (
            <GlassButton variant="plain" onClick={select.exit}>
              Done
            </GlassButton>
          ) : (
            <>
              <Link href={hrefWithFilters("/globe", filters)} aria-label="Show on globe" title="Show on globe" className={iconButtonVariants({ variant: "plain", size: "lg" })}>
                <Globe2 strokeWidth={2.1} aria-hidden />
              </Link>
              <IconButton variant="plain" size="lg" label="Select people" title="Select" icon={<CircleCheck strokeWidth={2.1} />} onClick={select.start} />
            </>
          ))}
      </header>

      <FilterBar filters={filters} onChange={setFilters} people={list.all} sort={sort} onSortChange={setSort} searchRef={searchRef} searchPlaceholder="Name, company, city" />

      {list.isPending ? (
        <PeopleListSkeleton header={false} />
      ) : list.isError && total === 0 ? (
        <EmptyState
          icon={<SearchX />}
          title="Couldn’t load your people"
          description="Check your connection and try again."
          action={
            <GlassButton variant="soft" onClick={() => list.refetch()}>
              Try again
            </GlassButton>
          }
        />
      ) : total === 0 ? (
        <EmptyState
          icon={<UserPlus />}
          title="Your network starts here"
          description="Add the first person you want to remember."
          action={
            <GlassButton variant="primary" onClick={() => setNewOpen(true)}>
              <Plus size={18} strokeWidth={2.6} aria-hidden /> Add a person
            </GlassButton>
          }
        />
      ) : (
        <div className="mt-2">
          <div hidden={list.filtered}>
            <DuplicateSuggestions people={list.all} />
          </div>
          {shown === 0 ? (
            <EmptyState
              compact
              icon={<SearchX />}
              title={query ? `No one matches “${query}”` : "No one matches these filters"}
              description={facets > 0 ? "Try removing a filter." : "Check the spelling, or look in the notes below."}
              action={
                <GlassButton variant="soft" size="sm" onClick={() => clear({ keepQuery: facets > 0 })}>
                  Clear {facets > 0 ? "filters" : "search"}
                </GlassButton>
              }
            />
          ) : (
            <PeopleVirtualList
              people={list.rows}
              view={list.view}
              query={query}
              detail={list.view.sort === "followup" || list.view.sort === "added" ? list.view.sort : "last"}
              onFollowUp={openFollowUp}
              handleRef={listHandle}
              selecting={select.selecting}
              selected={select.selected}
              onToggle={select.toggle}
              leaving={leaving}
              lastOpenedId={lastOpenedId}
              restore={restore}
              // Room for the A–Z index along the right edge.
              className={alphaIndex ? "max-lg:mr-2" : undefined}
            />
          )}
          {alphaIndex && !select.selecting && <AlphaIndex rows={list.rows} onJump={(i) => listHandle.current?.scrollToIndex(i)} />}
        </div>
      )}

      <NoteHits query={query} people={list.all} />

      {!select.selecting && query.length < NOTE_SEARCH_MIN && !list.isPending && (
        <Link
          href="/people/deleted"
          transitionTypes={NAV_FORWARD}
          className="pressable hit-44 mx-auto mt-5 flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-footnote font-medium text-fg-3 hover:bg-fill-1 hover:text-fg-2"
        >
          <Trash2 size={14} strokeWidth={2.2} aria-hidden /> Recently deleted
          <ChevronRight size={14} strokeWidth={2.4} aria-hidden className="-mr-1 text-fg-4" />
        </Link>
      )}

      {select.selecting && (
        <SelectionBar
          count={chosen.length}
          label="people"
          allSelected={select.allSelected}
          onAll={select.all}
          onNone={select.none}
          actionLabel="Delete"
          actionIcon={<Trash2 size={17} strokeWidth={2.2} aria-hidden />}
          onAction={() => void removeChosen()}
          onCancel={select.exit}
        />
      )}

      <NewPersonSheet open={newOpen} onClose={() => setNewOpen(false)} />
      <FollowUpSheet
        open={followUp.open}
        onOpenChange={(open) => setFollowUp((f) => ({ ...f, open }))}
        personId={followUp.person?.id ?? ""}
        personName={followUp.person?.displayName ?? ""}
      />
    </>
  );
}
