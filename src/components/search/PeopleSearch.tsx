"use client";
import "./search.css";
import { ArrowRight, NotebookPen, Search, UserPlus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { Avatar } from "@/components/glass/Avatar";
import { Chip } from "@/components/glass/Chip";
import { openQuickAdd } from "@/components/people/QuickAddPersonHost";
import { NAV_FORWARD, TAB } from "@/components/shell/transitions";
import { Highlight, Snippet } from "@/components/ui/Highlight";
import { Kbd } from "@/components/ui/Kbd";
import { LoadErrorLine } from "@/components/ui/LoadError";
import { EMPTY_FILTERS } from "@/lib/filters/people-filters";
import type { Load } from "@/lib/offline/useLoad";
import { recentPeople, useRecentIds } from "@/lib/people/recent";
import { useIntentPrefetch } from "@/lib/queries/intent-prefetch";
import { useNewNote } from "@/lib/queries/notes";
import { useEveryoneList, usePeopleNoteSearch } from "@/lib/queries/people-index";
import type { NoteSearchHit, PersonIndexRow } from "@/lib/queries/types";
import { cn, flag } from "@/lib/utils";

const MAX_PEOPLE = 6;
const MAX_NOTES = 3;

type Option =
  | { kind: "person"; id: string; href: string; person: PersonIndexRow }
  | { kind: "note"; id: string; href: string; hit: NoteSearchHit }
  | { kind: "all"; id: string; href: string; count: number }
  | { kind: "add"; id: string; name: string };

type Props = {
  inputRef: RefObject<HTMLInputElement | null>;
  /** `hero`: the big field on Home. `palette`: flush inside the ⌘K dialog. */
  variant?: "hero" | "palette";
  /** A result was opened (the palette closes). */
  onNavigate?: () => void;
  onSearchingChange?: (searching: boolean) => void;
};

/**
 * Find a person: results from the cached index on every keystroke (offline too), notes that
 * mention the words a beat later, and "Add …" for someone new. Arrow keys and Enter work without
 * leaving the field; ⌘↵ starts a note on the highlighted person.
 */
export function PeopleSearch({ inputRef, variant = "hero", onNavigate, onSearchingChange }: Props) {
  const [query, setQuery] = useState("");
  const searching = !!query.trim();
  const update = (next: string) => {
    setQuery(next);
    if (!!next.trim() !== searching) onSearchingChange?.(!!next.trim());
  };
  const [active, setActive] = useState(0);
  const listId = useId();
  const router = useRouter();
  const newNote = useNewNote();
  const { options, term, load } = useOptions(query, variant === "palette");
  const index = Math.min(active, options.length - 1);
  const current = options[index];

  const open = (o: Option) => {
    if (o.kind === "add") openQuickAdd({ name: o.name });
    else router.push(o.href, { transitionTypes: o.kind === "all" ? TAB : NAV_FORWARD });
    onNavigate?.();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape" && query) {
      e.preventDefault();
      e.stopPropagation();
      update("");
    } else if (e.key === "Escape") inputRef.current?.blur();
    if (!current) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((index + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if ((e.metaKey || e.ctrlKey) && current.kind === "person") {
        newNote(current.id);
        onNavigate?.();
      } else open(current);
    }
  };

  return (
    <>
      <div className={cn("people-search-field", variant === "hero" ? "surface rounded-lg elevation-e2" : "border-b-[0.5px] border-separator")}>
        <Search size={21} strokeWidth={2.2} aria-hidden className="pointer-events-none shrink-0 text-fg-3" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Search people"
          aria-expanded={options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={current ? `${listId}-${current.id}` : undefined}
          enterKeyHint="go"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="words"
          spellCheck={false}
          placeholder="Search people"
          value={query}
          onChange={(e) => {
            setActive(0);
            update(e.target.value);
          }}
          onKeyDown={onKeyDown}
          className="h-full min-w-0 flex-1 bg-transparent text-title3 font-normal text-fg outline-none placeholder:text-fg-3"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              update("");
              inputRef.current?.focus();
            }}
            className="pressable hit-44 grid size-6 shrink-0 place-items-center rounded-full bg-fill-3 text-fg-2"
          >
            <X size={14} strokeWidth={2.8} aria-hidden />
          </button>
        ) : (
          variant === "hero" && (
            <Kbd decorative className="max-lg:hidden">
              ⌘K
            </Kbd>
          )
        )}
      </div>

      {(searching || variant === "palette") && !load.ready && (
        <div className={cn("px-4 py-3.5", variant === "hero" && "surface mt-2.5 rounded-lg")}>
          {load.failed ? <LoadErrorLine what="your people" load={load} /> : <p role="status" className="text-footnote text-fg-3">Loading your people…</p>}
        </div>
      )}
      {options.length > 0 && (
        <Results id={listId} options={options} index={index} term={term} searching={searching} variant={variant} onHover={setActive} onOpen={open} />
      )}
    </>
  );
}

function useOptions(query: string, recents: boolean): { options: Option[]; term: string; load: Load } {
  const term = useDeferredValue(query.trim());
  const filters = useMemo(() => ({ ...EMPTY_FILTERS, q: term }), [term]);
  const { rows, all, load } = useEveryoneList(filters, "recent");
  const notes = usePeopleNoteSearch(term);
  const opened = useRecentIds();
  if (!load.ready || (!term && !recents)) return { options: [], term, load };
  const people = term ? rows.slice(0, MAX_PEOPLE) : recentPeople(all, opened, MAX_PEOPLE);
  const options: Option[] = people.map((person) => ({ kind: "person", id: person.id, href: `/people/${person.id}`, person }));
  if (!term) return { options, term, load };
  const known = rows.filter((p) => p.stage !== "to_meet").length;
  if (known > MAX_PEOPLE) options.push({ kind: "all", id: "all", href: `/people?q=${encodeURIComponent(term)}`, count: known });
  options.push({ kind: "add", id: "add", name: term });
  // Last, as they arrive later: nothing above them moves under the highlight.
  for (const hit of notes.hits.slice(0, MAX_NOTES)) options.push({ kind: "note", id: hit.id, href: `/people/${hit.personId}/notes/${hit.id}`, hit });
  return { options, term, load };
}

const HEADING: Partial<Record<Option["kind"], string>> = { note: "In notes" };

type ResultsProps = { id: string; options: Option[]; index: number; term: string; searching: boolean; variant: "hero" | "palette"; onHover: (i: number) => void; onOpen: (o: Option) => void };

function Results({ id, options, index, term, searching, variant, onHover, onOpen }: ResultsProps) {
  const list = useRef<HTMLDivElement>(null);
  const glider = useRef<HTMLSpanElement>(null);

  // One highlight that glides between rows, instead of a background on each.
  useLayoutEffect(() => {
    const row = list.current?.querySelector<HTMLElement>("[aria-selected=true]");
    if (!row || !glider.current) return;
    glider.current.style.transform = `translateY(${row.offsetTop}px)`;
    glider.current.style.height = `${row.offsetHeight}px`;
    row.scrollIntoView({ block: "nearest" });
  }, [index, options]);

  return (
    <div className={cn("search-results", variant === "hero" && "surface mt-2.5 rounded-lg elevation-e3")}>
      <div ref={list} id={id} role="listbox" aria-label={searching ? "Results" : "Recent people"} className="relative p-1.5">
        <span ref={glider} aria-hidden className="search-glider" />
        {!searching && <Heading>Recent</Heading>}
        {options.map((o, i) => (
          <div key={o.id} role="presentation">
            {HEADING[o.kind] && options[i - 1]?.kind !== o.kind && <Heading>{HEADING[o.kind]}</Heading>}
            <Row id={`${id}-${o.id}`} option={o} term={term} selected={i === index} onHover={() => onHover(i)} onOpen={() => onOpen(o)} />
          </div>
        ))}
      </div>
      <p aria-hidden className="flex items-center gap-4 border-t-[0.5px] border-separator px-4 py-2 text-caption text-fg-3 pointer-coarse:hidden">
        <span className="flex items-center gap-1.5">
          <Kbd>↵</Kbd> Open
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>⌘↵</Kbd> New note
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>↑↓</Kbd> Move
        </span>
      </p>
    </div>
  );
}

const Heading = ({ children }: { children: ReactNode }) => (
  <div role="presentation" className="px-3 pt-2.5 pb-1 text-footnote font-medium text-fg-3">
    {children}
  </div>
);

const PREFETCH_AFTER_MS = 120;

function Row({ id, option: o, term, selected, onHover, onOpen }: { id: string; option: Option; term: string; selected: boolean; onHover: () => void; onOpen: () => void }) {
  const props = {
    id,
    role: "option" as const,
    "aria-selected": selected,
    tabIndex: -1,
    onPointerMove: (e: { pointerType: string }) => !selected && e.pointerType === "mouse" && onHover(),
    className: "relative flex min-h-13 w-full items-center gap-3 rounded-md px-3 py-1.5 text-left outline-none active:bg-fill-2",
  };
  if (o.kind === "add")
    return (
      <button type="button" {...props} onClick={onOpen}>
        <Glyph icon={<UserPlus />} />
        <span className="min-w-0 truncate text-body text-fg-2">
          Add <span className="font-semibold text-fg">{o.name}</span>
        </span>
      </button>
    );
  return <LinkRow option={o} term={term} selected={selected} onOpen={onOpen} rowProps={props} />;
}

function LinkRow({ option: o, term, selected, onOpen, rowProps }: { option: Exclude<Option, { kind: "add" }>; term: string; selected: boolean; onOpen: () => void; rowProps: object }) {
  const prefetch = useIntentPrefetch(o.href, o.kind === "person" ? { personId: o.id } : o.kind === "note" ? { noteId: o.id } : {});
  const warm = prefetch.onFocus;
  // The highlighted result is what Enter opens: have it ready.
  useEffect(() => {
    if (!selected) return;
    const t = setTimeout(warm, PREFETCH_AFTER_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `warm` only depends on href
  }, [selected, o.href]);

  return (
    <Link
      href={o.href}
      prefetch={false}
      {...rowProps}
      onTouchStart={prefetch.onTouchStart}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        onOpen();
      }}
    >
      {o.kind === "person" ? (
        <PersonResult p={o.person} term={term} />
      ) : o.kind === "note" ? (
        <>
          <Glyph icon={<NotebookPen />} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-subhead font-medium text-fg">
              {o.hit.personName}
              {o.hit.title && <span className="font-normal text-fg-2"> · {o.hit.title}</span>}
            </span>
            <span className="block truncate text-footnote text-fg-3">
              <Snippet text={o.hit.snippet} />
            </span>
          </span>
        </>
      ) : (
        <>
          <Glyph icon={<ArrowRight />} />
          <span className="text-body text-fg-2">See all {o.count.toLocaleString("en")} people</span>
        </>
      )}
    </Link>
  );
}

function PersonResult({ p, term }: { p: PersonIndexRow; term: string }) {
  const city = p.homeLocation;
  const sub = [p.headline, p.company, city?.name].filter(Boolean).join(" · ");
  return (
    <>
      <Avatar name={p.displayName} src={p.avatarUrl} size={40} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body text-fg">
          <Highlight text={p.displayName} query={term} />
        </span>
        {sub && (
          <span className="block truncate text-footnote text-fg-3">
            <Highlight text={sub} query={term} />
          </span>
        )}
      </span>
      {p.stage === "to_meet" && <Chip size="sm">To meet</Chip>}
      {city && <span aria-hidden>{flag(city.countryCode)}</span>}
    </>
  );
}

const Glyph = ({ icon }: { icon: ReactNode }) => (
  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-fill-1 text-fg-3 [&_svg]:size-[18px]">
    {icon}
  </span>
);
