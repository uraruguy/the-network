"use client";
import "./people.css";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { BellPlus, Copy, NotebookPen, UserRound } from "lucide-react";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type MouseEvent, type Ref, type SyntheticEvent } from "react";
import { primeKeyboard } from "@/components/notes/keyboard";
import { ContextMenu } from "@/components/ui/ContextMenu";
import type { MenuItem } from "@/components/ui/Menu";
import { toast } from "@/components/ui/Toast";
import { useNow } from "@/lib/clock";
import type { PeopleRow } from "@/lib/filters/people-filters";
import { rememberListPosition, restoreScrollTop } from "@/lib/people/list-memory";
import { useNewNote } from "@/lib/queries/notes";
import { cn } from "@/lib/utils";
import { usePersonLinks } from "./list/usePersonLinks";
import { SWIPE_WIDTH, useRowSwipe } from "./list/useRowSwipe";
import { PERSON_ROW_HEIGHT, PersonRow, type RowDetail } from "./PersonRow";

/** The list has been still this long: the people on screen get their pages fetched ahead. */
const WARM_MS = 500;
/** How long the "you were here" glow stays on the row you came back to. */
const RETURN_GLOW_MS = 1600;

export type PeopleVirtualListHandle = { scrollToIndex: (index: number) => void };

export type PeopleVirtualListProps = {
  people: readonly PeopleRow[];
  /** Same object while the filters and sort are: a change in `people` alone means someone left or joined, and rows glide. */
  view: unknown;
  query: string;
  detail: RowDetail;
  onFollowUp: (person: PeopleRow) => void;
  /** Imperative scroll (A–Z index). */
  handleRef?: Ref<PeopleVirtualListHandle>;
  /** Select mode: rows toggle instead of opening (shift-click selects a range). */
  selecting: boolean;
  selected: ReadonlySet<string>;
  onToggle: (id: string, range: boolean) => void;
  /** Rows on their way out (see useFold). */
  leaving: ReadonlySet<string>;
  /** The person opened last from this list, and where the list was then. */
  lastOpenedId: string | null;
  /** Put the list back where it was (once per mount); null starts at the top. */
  restore: { scrollY: number; personId: string | null } | null;
  className?: string;
};

/** Height the sticky search and filters cover at the top. */
function barInset(): number {
  const bar = document.querySelector<HTMLElement>("[data-filter-bar]");
  return bar ? bar.offsetHeight + (parseFloat(getComputedStyle(bar).top) || 0) : 0;
}

const rowId = (e: SyntheticEvent) => (e.target as HTMLElement).closest<HTMLElement>("[data-person-id]")?.dataset.personId;

/**
 * The people list as one grouped surface, virtualized against the window scroll (the app shell
 * scrolls the document) with fixed-height rows. Rows are plain markup: opening, prefetching,
 * selecting and the context menu (right-click / long-press) are all handled here, once.
 */
export function PeopleVirtualList({ people, view, query, detail, onFollowUp, handleRef, selecting, selected, onToggle, leaving, lastOpenedId, restore, className }: PeopleVirtualListProps) {
  "use no memo";
  const now = useNow();
  const listRef = useRef<HTMLUListElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  const [returningId, setReturningId] = useState<string | null>(null);
  const [openedId, setOpenedId] = useState(lastOpenedId);
  const links = usePersonLinks(setOpenedId);
  const newNote = useNewNote();
  const swipe = useRowSwipe(!selecting);
  const addNote = (id: string) => {
    rememberListPosition(id);
    primeKeyboard();
    newNote(id);
  };

  // The list's document offset (header + filter bar above it). Re-measured when anything above resizes.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const measure = () => setScrollMargin(Math.round(el.getBoundingClientRect().top + window.scrollY));
    measure();
    const ro = new ResizeObserver(measure);
    for (let n: Element | null = el.parentElement; n && n !== document.body; n = n.parentElement) {
      for (const sib of Array.from(n.children)) if (sib !== el && !sib.contains(el)) ro.observe(sib);
      if (n.tagName === "MAIN") break;
    }
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const virtualizer = useWindowVirtualizer({
    count: people.length,
    estimateSize: () => PERSON_ROW_HEIGHT,
    // Results of a search are read from the top; every extra row is mounted again on each key.
    overscan: query ? 2 : 6,
    scrollMargin,
    getItemKey: (i) => people[i]!.id,
  });

  const { startIndex = 0, endIndex = -1 } = virtualizer.range ?? {};
  useEffect(() => {
    const t = setTimeout(() => links.warmPages(people.slice(startIndex, endIndex + 1).map((p) => p.id)), WARM_MS);
    return () => clearTimeout(t);
  }, [links, people, startIndex, endIndex]);

  // Rows glide only when someone left or joined (set before the browser styles this commit). A new
  // search, filter or order is instead read from its first row, not from wherever the old one was.
  const shown = useRef({ people, view });
  useLayoutEffect(() => {
    const prev = shown.current;
    shown.current = { people, view };
    if (prev.people === people && prev.view === view) return;
    listRef.current!.toggleAttribute("data-glide", prev.view === view);
    // The offset the virtualizer tracks: asking the window would force a layout on every key.
    if (prev.view === view || !virtualizer.scrollOffset) return;
    // Measured now: this commit may also have changed what is above the list.
    const top = Math.round(listRef.current!.getBoundingClientRect().top + window.scrollY) - barInset();
    if (virtualizer.scrollOffset > top) window.scrollTo({ top, behavior: "instant" });
  }, [people, view, virtualizer]);

  // Coming back from a profile (back, after an edit, after removing them): the list where you left
  // it, the person you opened in view. Once per mount, after the first measured layout; re-applied
  // on the next frame in case the router's own scroll handling runs after us.
  const restored = useRef(false);
  useLayoutEffect(() => {
    if (restored.current || !restore || !people.length || !scrollMargin) return;
    restored.current = true;
    const tabBar = document.querySelector<HTMLElement>(".tab-bar:not([data-hidden])");
    const index = restore.personId ? people.findIndex((p) => p.id === restore.personId) : -1;
    const top = restoreScrollTop({
      savedScrollY: restore.scrollY,
      index,
      rowHeight: PERSON_ROW_HEIGHT,
      listTop: scrollMargin,
      rowCount: people.length,
      viewportHeight: window.innerHeight,
      insetTop: barInset(),
      insetBottom: tabBar && getComputedStyle(tabBar).display !== "none" ? tabBar.offsetHeight : 0,
      documentHeight: Math.max(document.documentElement.scrollHeight, scrollMargin + people.length * PERSON_ROW_HEIGHT),
    });
    window.scrollTo({ top, behavior: "instant" });
    // Not cancelled on re-run: a fresh people array (background refresh) must not drop the glow.
    requestAnimationFrame(() => {
      if (Math.abs(window.scrollY - top) > 2) window.scrollTo({ top, behavior: "instant" });
      if (index >= 0) setReturningId(restore.personId);
    });
  }, [restore, people, scrollMargin]);

  useEffect(() => {
    if (!returningId) return;
    const t = setTimeout(() => setReturningId(null), RETURN_GLOW_MS);
    return () => clearTimeout(t);
  }, [returningId]);

  // Lands the row just below the sticky filter bar (rows are fixed-height, so the offset is exact).
  useImperativeHandle(handleRef, () => ({ scrollToIndex: (index) => window.scrollTo({ top: Math.max(0, scrollMargin + index * PERSON_ROW_HEIGHT - barInset()) }) }), [scrollMargin]);

  // Context menu target: the row under the pointer when the menu opens.
  const [target, setTarget] = useState<PeopleRow | null>(null);
  const pickTarget = (e: SyntheticEvent) => {
    const id = rowId(e);
    setTarget((id && people.find((p) => p.id === id)) || null);
  };
  const items: MenuItem[] =
    target
      ? [
        { label: "Open", icon: <UserRound />, onSelect: () => links.open(target.id) },
        { label: "Follow up…", icon: <BellPlus />, onSelect: () => onFollowUp(target) },
        { label: "New note", icon: <NotebookPen />, onSelect: () => addNote(target.id) },
        "separator",
        {
          label: "Copy name",
          icon: <Copy />,
          onSelect: () => {
            navigator.clipboard?.writeText(target.displayName).then(
              () => toast({ title: "Name copied", description: target.displayName }),
              () => toast({ title: "Couldn't copy", type: "error" }),
            );
          },
        },
      ]
      : [];

  const onClick = (e: MouseEvent) => {
    const id = rowId(e);
    if (!id) return;
    if (swipe.openId || swipe.dismissed.current) {
      e.preventDefault();
      swipe.close();
    } else if (selecting) onToggle(id, e.shiftKey);
    else if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      links.open(id);
    }
  };
  const warm = (load: (id: string) => void) => (e: SyntheticEvent) => {
    const id = selecting ? undefined : rowId(e);
    if (id) load(id);
  };

  return (
    <ContextMenu disabled={selecting} items={items} title={target?.displayName} className={cn("block", className)}>
      <ul
        ref={listRef}
        aria-label="People"
        {...swipe.handlers}
        onPointerDownCapture={pickTarget}
        onContextMenuCapture={pickTarget}
        onClick={onClick}
        onPointerOver={warm(links.prefetchPage)}
        onTouchStart={warm(links.prefetchPage)}
        onFocus={warm(links.prefetch)}
        className="people-rows surface relative overflow-hidden rounded-lg"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualizer.getVirtualItems().map((item) => {
          const p = people[item.index]!;
          return (
            <li
              key={item.key}
              data-last={item.index === people.length - 1 ? "" : undefined}
              aria-posinset={item.index + 1}
              aria-setsize={people.length}
              className={cn("absolute inset-x-0 top-0", leaving.has(p.id) && "person-leaving")}
              style={{ transform: `translateY(${item.index * PERSON_ROW_HEIGHT}px)` }}
            >
              {swipe.openId === p.id && (
                <div className="person-actions" style={{ width: SWIPE_WIDTH }}>
                  <button
                    type="button"
                    onClick={() => {
                      swipe.close();
                      onFollowUp(p);
                    }}
                    className="bg-fill-2 text-fg-2"
                  >
                    <BellPlus size={20} strokeWidth={2.1} aria-hidden /> Follow up
                  </button>
                  <button type="button" onClick={() => addNote(p.id)} className="bg-accent-fill text-accent-fg">
                    <NotebookPen size={20} strokeWidth={2.1} aria-hidden /> Note
                  </button>
                </div>
              )}
              <PersonRow
                p={p}
                now={now}
                detail={detail}
                query={query}
                selecting={selecting}
                selected={selecting && selected.has(p.id)}
                opened={p.id === openedId}
                returning={p.id === returningId}
              />
            </li>
          );
        })}
      </ul>
    </ContextMenu>
  );
}
