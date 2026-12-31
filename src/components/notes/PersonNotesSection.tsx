"use client";
import { useEffect, useEffectEvent, useId, useState } from "react";
import { GlassButton } from "@/components/glass/GlassButton";
import { NotesSkeleton } from "@/components/skeletons/PersonSkeleton";
import { LoadError, LoadErrorLine } from "@/components/ui/LoadError";
import { useCacheReady } from "@/lib/offline/useCacheReady";
import { useLoad } from "@/lib/offline/useLoad";
import { useNewNote } from "@/lib/queries/notes";
import { usePersonDetail, usePersonNotes } from "@/lib/queries/people";
import type { NoteSummary } from "@/lib/queries/types";
import { usePreloadNoteEditorOnIdle } from "./loadEditor";
import { NotesList } from "./NotesList";
import { QuickNoteComposer } from "./QuickNoteComposer";

export type PersonNotesSectionProps = {
  personId: string;
  personName: string;
  /** Start with every loaded note instead of the newest few (the notes page). */
  full?: boolean;
};

const PAGE_SIZE = 50;
/** Notes shown before "Show all"; up to two more than that just show. */
const PREVIEW = 6;

/** A person's notes: write one right here, then the newest few, then all of them. */
export function PersonNotesSection({ personId, personName, full = false }: PersonNotesSectionProps) {
  const headingId = useId();
  // Cached data only once it may render (see useCacheReady): server HTML and hydration agree.
  const cacheReady = useCacheReady();
  const detail = usePersonDetail(personId);
  const person = cacheReady ? detail.data : undefined;
  const load = useLoad(detail);
  const [expanded, setExpanded] = useState(full);
  // The person page carries the newest 50 (pinned first); older ones are paged in from here.
  const [older, setOlder] = useState(false);
  const all = usePersonNotes(older ? personId : null, { pageSize: PAGE_SIZE });
  const olderLoad = useLoad(all);
  const newNote = useNewNote();
  usePreloadNoteEditorOnIdle();

  // ⌘N: new note for this person. Capture phase, so this runs before the shell's ⌘N (New
  // person), which skips handled events — one shortcut, one action.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.repeat || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "n") return;
    e.preventDefault();
    newNote(personId);
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listener, true);
    return () => window.removeEventListener("keydown", listener, true);
  }, []);

  const byId = new Map<string, NoteSummary>();
  for (const page of (cacheReady ? all.data?.pages : undefined) ?? []) for (const n of page.items) byId.set(n.id, n);
  for (const n of person?.notes ?? []) byId.set(n.id, n);
  const notes = [...byId.values()];

  const total = Math.max(person?.notesCount ?? 0, notes.length);
  const collapsed = !expanded && notes.length > PREVIEW + 2;
  const more = collapsed || (older ? all.hasNextPage : total > notes.length);
  const showMore = () => {
    if (collapsed) setExpanded(true);
    else if (older) void all.fetchNextPage();
    else setOlder(true);
  };

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <h2 id={headingId} className="flex items-baseline gap-2 px-1 text-title3 text-fg">
        Notes
        {total > 0 && <span className="text-subhead font-medium text-fg-3 tabular-nums">{total}</span>}
      </h2>
      <QuickNoteComposer personId={personId} personName={personName} />
      {load.failed ? (
        <LoadError compact what="notes" load={load} />
      ) : !load.ready ? (
        <NotesSkeleton />
      ) : (
        // Keyed: switching to the full list shows it at once instead of unfolding every row.
        notes.length > 0 && <NotesList key={expanded ? "all" : "recent"} notes={notes} personId={personId} personName={personName} limit={expanded ? undefined : collapsed ? PREVIEW : PREVIEW + 2} />
      )}
      {older && olderLoad.failed && <LoadErrorLine what="older notes" load={olderLoad} className="text-center" />}
      {more && (
        <GlassButton variant="plain" size="sm" className="mx-auto flex" loading={older && all.isFetching} onClick={showMore}>
          {collapsed ? `Show all ${total.toLocaleString("en")}` : "Show older"}
        </GlassButton>
      )}
    </section>
  );
}
