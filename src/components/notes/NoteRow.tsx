"use client";
import { Pin } from "lucide-react";
import Link from "next/link";
import type { KeyboardEvent } from "react";
import { NAV_FORWARD } from "@/components/shell/transitions";
import { formatNoteRowDate } from "@/lib/notes/grouping";
import { displayTitle } from "@/lib/notes/title";
import { useIntentPrefetch } from "@/lib/queries/intent-prefetch";
import type { NoteSummary } from "@/lib/queries/types";
import { cn } from "@/lib/utils";
import { noteBody } from "./excerpt";
import { isNoteKind, KIND_META } from "./kinds";

/** One note to read at a glance: its first line, when it was, and a few lines of what it says. */
export function NoteRow({ note, today, ahead, onKeyDown }: { note: NoteSummary; today: number; /** Load its page before it is touched. */ ahead: boolean; onKeyDown?: (e: KeyboardEvent<HTMLAnchorElement>) => void }) {
  const href = `/people/${note.personId}/notes/${note.id}`;
  const prefetch = useIntentPrefetch(href, { personId: note.personId, noteId: note.id });
  const body = noteBody(note);
  const kind = isNoteKind(note.kind) && note.kind !== "note" ? KIND_META[note.kind] : null;
  return (
    <Link
      href={href}
      prefetch={ahead}
      transitionTypes={NAV_FORWARD}
      {...prefetch}
      onKeyDown={onKeyDown}
      className="block px-4 py-3.5 outline-none transition-colors duration-150 focus-visible:bg-fill-1 active:bg-fill-2 [@media(hover:hover)]:hover:bg-fill-1"
    >
      <span className="flex items-center gap-1.5 text-footnote text-fg-3">
        {note.pinned && <Pin size={12} strokeWidth={2.4} role="img" aria-label="Pinned" className="text-accent-text" />}
        {kind && (
          <span className="flex items-center gap-1 text-fg-2">
            {kind.icon(13)}
            {kind.label}
          </span>
        )}
        <span className="tabular-nums" suppressHydrationWarning>
          {formatNoteRowDate(note.occurredAt, today)}
        </span>
      </span>
      <span className={cn("mt-1 text-headline text-fg", body ? "line-clamp-2" : "line-clamp-4")}>{displayTitle(note)}</span>
      {body && <span className="mt-0.5 line-clamp-3 text-subhead whitespace-pre-line text-fg-2">{body}</span>}
    </Link>
  );
}
