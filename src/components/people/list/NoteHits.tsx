"use client";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/glass/Avatar";
import { NAV_FORWARD } from "@/components/shell/transitions";
import { Snippet } from "@/components/ui/Highlight";
import { LoadErrorLine } from "@/components/ui/LoadError";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { Spinner } from "@/components/ui/Spinner";
import type { PeopleRow } from "@/lib/filters/people-filters";
import { NOTE_SEARCH_MIN, usePeopleNoteSearch } from "@/lib/queries/people-index";
import type { NoteSearchHit } from "@/lib/queries/types";
import { cn } from "@/lib/utils";
import { compactAgo } from "../PersonRow";

const COLLAPSED = 5;

/** Notes mentioning the search, under the people. Nothing renders until a typing pause has sent the search. */
export function NoteHits({ query, people }: { query: string; people: readonly PeopleRow[] }) {
  const { query: searched, hits, isUpdating, isError, error, refetch } = usePeopleNoteSearch(query);
  const [expanded, setExpanded] = useState(false);
  if (query.trim().length < NOTE_SEARCH_MIN || searched.length < NOTE_SEARCH_MIN) return null;
  const shown = expanded ? hits : hits.slice(0, COLLAPSED);

  return (
    <section aria-labelledby="people-note-hits" className="mt-7">
      <h2 id="people-note-hits" className="mb-2 flex items-center gap-2 px-1 text-headline text-fg">
        In notes
        {isUpdating && <Spinner size={14} className="text-fg-3" />}
      </h2>
      {hits.length > 0 ? (
        <ul className={cn("surface overflow-hidden rounded-lg transition-opacity duration-200", isUpdating && "opacity-70")}>
          {shown.map((hit) => (
            <li key={hit.id} className="group/item">
              <NoteHitRow hit={hit} avatarUrl={people.find((p) => p.id === hit.personId)?.avatarUrl ?? null} />
            </li>
          ))}
        </ul>
      ) : (
        !isUpdating &&
        (isError ? (
          <LoadErrorLine what="notes" load={{ error, retrying: false, retry: () => void refetch() }} className="px-1" />
        ) : (
          <p className="px-1 text-subhead text-fg-3">{`No notes mention “${searched}”.`}</p>
        ))
      )}
      {hits.length > COLLAPSED && (
        <button type="button" onClick={() => setExpanded((e) => !e)} className="pressable hit-44 mt-1.5 h-8 rounded-full px-3 text-footnote font-medium text-accent-text hover:bg-accent-soft">
          {expanded ? "Show fewer" : `Show all ${hits.length} notes`}
        </button>
      )}
    </section>
  );
}

function NoteHitRow({ hit, avatarUrl }: { hit: NoteSearchHit; avatarUrl: string | null }) {
  return (
    <Link
      href={`/people/${hit.personId}/notes/${hit.id}`}
      transitionTypes={NAV_FORWARD}
      className={cn(
        "relative flex gap-3 px-4 py-3 outline-none transition-colors duration-150 active:bg-fill-2 focus-visible:bg-fill-1 [@media(hover:hover)]:hover:bg-fill-1",
        "after:absolute after:right-0 after:bottom-0 after:left-[60px] after:h-[0.5px] after:bg-separator group-last/item:after:hidden",
      )}
    >
      <Avatar name={hit.personName} src={avatarUrl} size={32} className="mt-0.5" />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-subhead">
            <span className="font-semibold text-fg">{hit.personName}</span>
            {hit.stage === "to_meet" && <span className="text-accent-text"> · To meet</span>}
            {hit.title && <span className="text-fg-2"> · {hit.title}</span>}
          </span>
          <RelativeTime date={hit.occurredAt} format={compactAgo} className="shrink-0 text-footnote text-fg-3 tabular-nums" />
        </span>
        <span className="mt-0.5 line-clamp-2 text-footnote text-fg-2">
          <Snippet text={hit.snippet} />
        </span>
      </span>
    </Link>
  );
}
